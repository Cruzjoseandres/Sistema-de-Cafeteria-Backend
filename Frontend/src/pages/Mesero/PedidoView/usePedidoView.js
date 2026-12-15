import { computeOccupiedMesas } from './occupiedMesas';
import { loadAccountsSnapshot, loadOrderSnapshot } from './loadOrderSnapshot';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { getPedidoById, getAllPedidos, updatePedido, deletePedido, generateWhatsAppPdf, syncPedidoDraft } from '../../../../services/PedidoService';
import { getCuentasByPedido, updateCuenta, cobrarTodoPedido, getQRUrl } from '../../../../services/CuentaService';
import { getDetallesByCuenta, bulkUpdateEntrega } from '../../../../services/DetallePedidoService';
import { getAllProductos } from '../../../../services/ProductoService';
import { getAllCategorias } from '../../../../services/CategoriaService';
import { getAllMesas } from '../../../../services/MesaService';
import { useNotification } from '../../../../hooks/useNotification';
import { getUserFromToken, getUserInfo } from '../../../../utils/TokenUtilities';

const generateTempId = () => -Math.floor(Math.random() * 1000000000);

export const usePedidoView = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const location = useLocation();

    const queryParams = new URLSearchParams(location.search);
    const viewMode = queryParams.get('mode') || 'edit';
    const isAdmin = getUserFromToken()?.rol === 'ADMINISTRADOR' || getUserInfo()?.rol === 'ADMINISTRADOR';
    const canDeleteCuenta = (cuenta) => Boolean(
        cuenta && (!cuenta.estado || cuenta.estado.id !== 3) && (isAdmin || cuenta.isNew || cuenta.id < 0)
    );

    // DB State
    const [pedido, setPedido] = useState(null);
    const [cuentas, setCuentas] = useState([]);
    const [detallesPorCuenta, setDetallesPorCuenta] = useState({});
    const paymentIdempotencyKeyRef = useRef(null);
    const draftIdempotencyKeyRef = useRef(null);
    const draftPayloadSigRef = useRef('');
    const draftRevisionRef = useRef(0);
    const savingRef = useRef(false);
    const savingCountRef = useRef(0);
    const loadGenerationRef = useRef(0);
    const isMountedRef = useRef(false);
    const activeOrderIdRef = useRef(null);

    // UI State for Modals
    const [showJustificativoModal, setShowJustificativoModal] = useState(false);
    const [justificativoText, setJustificativoText] = useState('');

    // Draft State
    const [draftCuentas, setDraftCuentas] = useState([]);
    // Mapa de cambios de entrega pendientes: { [detalleId]: cantidad_entregada }
    const deliveryPendingMap = useRef({});
    const deliveryFlushTimeout = useRef(null);
    const deliveryRequest = useRef(Promise.resolve());
    const deliveryErrorHandler = useRef(null);
    const [draftDetallesPorCuenta, setDraftDetallesPorCuenta] = useState({});
    const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

    const [productos, setProductos] = useState([]);
    const [categorias, setCategorias] = useState([]);
    const [mesas, setMesas] = useState([]);
    const [occupiedMesaIds, setOccupiedMesaIds] = useState(new Set());

    const [loading, setLoading] = useState(true);
    const [saving, setSavingState] = useState(false);
    // A nested draft save releases only its own share of the payment's lock.
    const beginSaving = useCallback(() => {
        ++savingCountRef.current;
        savingRef.current = true;
        setSavingState(true);
    }, []);
    const endSaving = useCallback(() => {
        savingCountRef.current = Math.max(0, savingCountRef.current - 1);
        savingRef.current = savingCountRef.current > 0;
        setSavingState(savingRef.current);
    }, []);
    const [error, setError] = useState(null);

    const [showAddCuentaModal, setShowAddCuentaModal] = useState(false);
    const [showAddItemModal, setShowAddItemModal] = useState(false);
    const [selectedCuentaId, setSelectedCuentaId] = useState(null);
    const [asignarNombre, setAsignarNombre] = useState(false);

    const [nombreCliente, setNombreCliente] = useState('');

    const [busquedaProducto, setBusquedaProducto] = useState('');
    const [filtroCategoria, setFiltroCategoria] = useState('');
    const [productosSeleccionados, setProductosSeleccionados] = useState({});

    // Payment State
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [paymentData, setPaymentData] = useState({
        cuentaId: null,
        tipo_pago: 'Efectivo',
        monto_pagado: '',
        monto_cambio: 0,
        comprobantes: [],
        qrUrl: getQRUrl(),
        totalCuenta: 0
    });

    // WhatsApp State
    const [showWhatsappModal, setShowWhatsappModal] = useState(false);
    const [whatsappPhone, setWhatsappPhone] = useState('');

    const { toast, confirm, showSuccess, showError, hideToast, showConfirm, cancelConfirm } = useNotification();

    const isActiveLoad = useCallback((gen, pedidoId) => (
        isMountedRef.current && gen === loadGenerationRef.current &&
        String(pedidoId) === String(activeOrderIdRef.current)
    ), []);

    const invalidateLoad = useCallback(() => {
        isMountedRef.current = false;
        ++loadGenerationRef.current;
    }, []);

    // Capture ownership before an action opens a dialog or sends a request.
    const captureAction = () => {
        const actionGen = loadGenerationRef.current;
        const orderId = pedido?.id;
        return () => orderId != null && isActiveLoad(actionGen, orderId);
    };

    const publishAccounts = useCallback(({ cuentas, detalles }, submittedRevision = draftRevisionRef.current) => {
        if (submittedRevision !== draftRevisionRef.current) {
            setHasUnsavedChanges(true);
            return;
        }
        setCuentas(cuentas);
        setDraftCuentas(JSON.parse(JSON.stringify(cuentas)));
        setDetallesPorCuenta(detalles);
        setDraftDetallesPorCuenta(JSON.parse(JSON.stringify(detalles)));
        setHasUnsavedChanges(false);
    }, []);

    const loadData = useCallback(async ({ refresh = false, expectedGeneration = loadGenerationRef.current, submittedRevision = draftRevisionRef.current } = {}) => {
        if (!isMountedRef.current || String(id) !== String(activeOrderIdRef.current)) return;
        const gen = refresh ? expectedGeneration : ++loadGenerationRef.current;
        const isActive = () => isActiveLoad(gen, id);
        if (!isActive()) return;
        cancelConfirm();
        setLoading(true);
        setError(null);
        // A payment refresh keeps its generation, current draft and outer lock.
        if (!refresh) {
            setPedido(null);
            publishAccounts({ cuentas: [], detalles: {} });
            setShowPaymentModal(false);
            setShowAddCuentaModal(false);
            setShowAddItemModal(false);
            setShowJustificativoModal(false);
            setShowWhatsappModal(false);
            savingCountRef.current = 0;
            savingRef.current = false;
            setSavingState(false);
            paymentIdempotencyKeyRef.current = null;
            draftIdempotencyKeyRef.current = null;
            draftPayloadSigRef.current = '';
        }
        try {
            const snapshot = await loadOrderSnapshot(id, {
                getPedidoById, getAllProductos, getAllCategorias, getAllMesas,
                getAllPedidos, getCuentasByPedido, getDetallesByCuenta,
            }, isActive);
            if (!isActive() || !snapshot) return;
            setPedido(snapshot.pedido);
            publishAccounts(snapshot, submittedRevision);
            setProductos(snapshot.productos);
            setCategorias(snapshot.categorias);
            setMesas(snapshot.mesas);
            setOccupiedMesaIds(computeOccupiedMesas(snapshot.pedidos, snapshot.pedido.id));
            setError(null);
        } catch (err) {
            if (!isActive()) return;
            console.error('Error al cargar datos del pedido:', err);
            setError('Error al cargar la información del pedido');
        } finally {
            if (isActive()) setLoading(false);
        }
    }, [id, isActiveLoad, publishAccounts, cancelConfirm]);

    useEffect(() => {
        isMountedRef.current = true;
        activeOrderIdRef.current = id;
        loadData();
        return invalidateLoad;
    }, [id, loadData, invalidateLoad]);

    const recalcularTotalesLocales = (cuentaId, nuevosDetalles) => {
        setDraftCuentas(prev => prev.map(c => {
            if (c.id === cuentaId) {
                const total = nuevosDetalles.reduce((sum, d) => sum + Number(d.subtotal || 0), 0);
                return { ...c, total };
            }
            return c;
        }));
    };

    const handleChangeMesa = async (idMesa) => {
        const gen = loadGenerationRef.current;
        if (!pedido || !isActiveLoad(gen, pedido.id)) return;
        try {
            beginSaving();
            const targetMesaId = idMesa === '' || idMesa === null || idMesa === 'null' ? null : Number(idMesa);
            const updated = await updatePedido(pedido.id, { id_mesa: targetMesaId });
            if (!isActiveLoad(gen, pedido.id)) return;
            setPedido(updated);
            try {
                const pedidosData = await getAllPedidos({ soloActivos: true });
                if (!isActiveLoad(gen, pedido.id)) return;
                setOccupiedMesaIds(computeOccupiedMesas(pedidosData, updated.id));
            } catch {
                // Ignorar error secundario al refrescar ocupación
            }
            if (!isActiveLoad(gen, pedido.id)) return;
            showSuccess(targetMesaId ? `Mesa asignada a Mesa ${updated.mesa?.numero}` : 'Pedido configurado sin mesa');
        } catch (err) {
            if (!isActiveLoad(gen, pedido.id)) return;
            console.error(err);
            try {
                const pedidosData = await getAllPedidos({ soloActivos: true });
                if (!isActiveLoad(gen, pedido.id)) return;
                setOccupiedMesaIds(computeOccupiedMesas(pedidosData, pedido.id));
            } catch {
                // Ignorar error secundario
            }
            if (!isActiveLoad(gen, pedido.id)) return;
            showError(err, 'No se pudo asignar/cambiar la mesa. Verifica si ya está ocupada.');
        } finally {
            if (isActiveLoad(gen, pedido.id)) endSaving();
        }
    };

    // --- TERMINAR Y CANCELAR PEDIDO (GLOBAL) ---
    const handleTerminarPedido = async () => {
        const isActive = captureAction();
        if (!isActive()) return;
        let currentCuentas = cuentas;
        if (hasUnsavedChanges) {
            const confirmedSave = await showConfirm('Tienes cambios sin guardar. Se guardarán antes de terminar el pedido. ¿Continuar?');
            if (!isActive()) return;
            if (!confirmedSave) return;
            const saveRes = await handleGuardarCambios(true);
            if (!isActive()) return;
            if (!saveRes?.success) return;
            currentCuentas = saveRes.cuentasData;
        }

        // VALIDAR que todas las cuentas estén pagadas (estado 3)
        const cuentasAbiertas = currentCuentas.filter(c => !c.estado || c.estado.id !== 3);
        if (cuentasAbiertas.length > 0) {
            showError(`No se puede terminar el pedido. Hay ${cuentasAbiertas.length} cuenta(s) pendientes de cobro.`);
            return;
        }

        const confirmed = await showConfirm('¿Estás seguro de TERMINAR este pedido? Se marcará como completado y la mesa quedará libre.', {
            confirmText: 'Sí, terminar',
            confirmVariant: 'success'
        });
        if (!isActive()) return;
        if (confirmed) {
            try {
                await updatePedido(pedido.id, { id_estado: 3 }); // 3 = Completado
                if (!isActive()) return;
                showSuccess('Pedido finalizado exitosamente. Mesa liberada.');
                const returnPath = location.state?.from || (window.location.pathname.startsWith('/admin') ? '/admin/ventas' : '/mesero/mesas');
                navigate(returnPath);
            } catch (err) {
                if (!isActive()) return;
                console.error(err);
                showError(err, 'Error al terminar el pedido');
            }
        }
    };

    const handleCancelarPedido = async () => {
        const isActive = captureAction();
        if (!isActive()) return;
        const confirmed = await showConfirm('¿Estás seguro de ELIMINAR este pedido? Esta acción es irreversible y requiere un justificativo para auditoría.', {
            confirmText: 'Sí, eliminar',
            confirmVariant: 'danger'
        });
        if (!isActive()) return;

        if (confirmed) {
            setJustificativoText('');
            setShowJustificativoModal(true);
        }
    };

    const confirmCancelarPedido = async () => {
        const isActive = captureAction();
        if (!isActive()) return;
        if (!justificativoText || justificativoText.trim().length < 5) {
            showError('Debes ingresar un justificativo válido (mínimo 5 caracteres).');
            return;
        }

        try {
            beginSaving();
            await deletePedido(pedido.id, justificativoText.trim());
            if (!isActive()) return;
            showSuccess('Pedido eliminado y guardado en auditoría');
            setShowJustificativoModal(false);
            const returnPath = location.state?.from || (window.location.pathname.startsWith('/admin') ? '/admin/ventas' : '/mesero/mesas');
            navigate(returnPath);
        } catch (err) {
            if (!isActive()) return;
            console.error(err);
            showError(err, 'Error al eliminar el pedido');
        } finally {
            if (isActive()) endSaving();
        }
    };

    // --- DRAFT GUARDAR Y DESCARTAR ---
    const handleGuardarCambios = async (silent = false) => {
        const gen = loadGenerationRef.current;
        if (!pedido || !isActiveLoad(gen, pedido.id)) return { success: false };
        beginSaving();
        try {
            const draftCuentasIds = draftCuentas.map(c => c.id);
            const deletedCuentaIds = cuentas
                .filter(c => !draftCuentasIds.includes(c.id))
                .map(c => c.id);

            const newCuentas = draftCuentas
                .filter(c => c.isNew || c.id < 0)
                .map(c => ({ tempId: c.id, nombre_cliente: c.nombre_cliente }));

            const deletedDetalleIds = [];
            const newDetalles = [];
            const updatedDetalles = [];

            for (const cuentaDraft of draftCuentas) {
                const dDetalles = draftDetallesPorCuenta[cuentaDraft.id] || [];
                const oDetalles = detallesPorCuenta[cuentaDraft.id] || [];
                const dDetIds = dDetalles.map(d => d.id);

                for (const o of oDetalles) {
                    if (!dDetIds.includes(o.id)) deletedDetalleIds.push(o.id);
                }
                for (const d of dDetalles) {
                    if (d.isNew || d.id < 0) {
                        newDetalles.push({
                            id_cuenta: cuentaDraft.id,
                            id_producto: d.producto.id,
                            cantidad: d.cantidad,
                            comentario: d.comentario || '',
                        });
                    } else if (d.id > 0 && d.isModified) {
                        updatedDetalles.push({
                            id: d.id,
                            cantidad: d.cantidad,
                            comentario: d.comentario,
                        });
                    }
                }
            }

            const payload = {
                deletedCuentaIds,
                deletedDetalleIds,
                newCuentas,
                newDetalles,
                updatedDetalles,
            };
            const sig = JSON.stringify(payload);
            if (!draftIdempotencyKeyRef.current || draftPayloadSigRef.current !== sig) {
                draftIdempotencyKeyRef.current = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                    ? crypto.randomUUID()
                    : `draft-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
                draftPayloadSigRef.current = sig;
            }

            const submittedRevision = draftRevisionRef.current;
            const result = await syncPedidoDraft(pedido.id, payload, draftIdempotencyKeyRef.current);
            if (!isActiveLoad(gen, pedido.id)) return { success: false };
            draftIdempotencyKeyRef.current = null;
            draftPayloadSigRef.current = '';

            const snapshot = result?.cuentas && result?.detallesPorCuenta
                ? { cuentas: result.cuentas, detalles: result.detallesPorCuenta }
                : await loadAccountsSnapshot(pedido.id, { getCuentasByPedido, getDetallesByCuenta }, () => isActiveLoad(gen, pedido.id));
            if (!isActiveLoad(gen, pedido.id)) return { success: false };
            if (draftRevisionRef.current !== submittedRevision) {
                setHasUnsavedChanges(true);
                return { success: false };
            }
            if (!snapshot) return { success: false };
            publishAccounts(snapshot);

            if (!silent) showSuccess('Cambios guardados exitosamente');
            return { success: true, cuentaIdMap: result?.cuentaIdMap || {}, cuentasData: snapshot.cuentas };
        } catch (error) {
            if (!isActiveLoad(gen, pedido.id)) return { success: false };
            console.error('Error al guardar borrador:', error);
            showError(error, 'Ocurrió un problema guardando tu pedido. Revisa tu conexión.');
            return { success: false, cuentaIdMap: {} };
        } finally {
            if (isActiveLoad(gen, pedido.id)) endSaving();
        }
    };

    const handleCancelarCambios = async () => {
        if (savingRef.current) return;
        const isActive = captureAction();
        if (!isActive()) return;
        if (!hasUnsavedChanges) return;
        const confirmed = await showConfirm('¿Descartar todos los cambios recientes sin guardar?');
        if (!isActive() || savingRef.current) return;
        if (confirmed) {
            ++draftRevisionRef.current;
            setDraftCuentas(JSON.parse(JSON.stringify(cuentas)));
            setDraftDetallesPorCuenta(JSON.parse(JSON.stringify(detallesPorCuenta)));
            setHasUnsavedChanges(false);
            showSuccess('Cambios descartados');
        }
    };

    // --- CUENTAS DRAFT ---
    const handleAddCuenta = () => {
        if (savingRef.current) return;
        ++draftRevisionRef.current;
        const newTempId = generateTempId();
        // Si el usuario no asignó nombre, auto-generar "Cuenta N"
        const autoNombre = asignarNombre && nombreCliente.trim()
            ? nombreCliente.trim()
            : `Cuenta ${draftCuentas.length + 1}`;

        const nuevaCuenta = {
            id: newTempId,
            id_pedido: pedido.id,
            nombre_cliente: autoNombre,
            total: 0,
            isNew: true
        };

        setDraftCuentas(prev => [...prev, nuevaCuenta]);
        setDraftDetallesPorCuenta(prev => ({ ...prev, [newTempId]: [] }));

        setHasUnsavedChanges(true);
        setNombreCliente('');
        setAsignarNombre(false);
        setShowAddCuentaModal(false);
        showSuccess(`Cuenta "${autoNombre}" agregada al borrador`);
    };

    const handleDeleteCuenta = async (cuentaId) => {
        if (savingRef.current) return;
        const isActive = captureAction();
        if (!isActive()) return;
        const targetCuenta = draftCuentas.find(c => c.id === cuentaId) || cuentas.find(c => c.id === cuentaId);
        if (!targetCuenta) return;

        if (!canDeleteCuenta(targetCuenta)) {
            showError(
                targetCuenta.estado?.id === 3
                    ? 'No se puede eliminar una cuenta pagada.'
                    : 'Solo un administrador puede eliminar cuentas existentes.'
            );
            return;
        }

        const isDraftCuenta = Boolean(targetCuenta.isNew || targetCuenta.id < 0);
        const confirmMessage = isDraftCuenta
            ? '¿Estás seguro de descartar esta cuenta nueva y todos sus items de tu borrador?'
            : '¿Estás seguro de quitar esta cuenta y todos sus items de tu borrador?';

        const confirmed = await showConfirm(confirmMessage);
        if (!isActive() || savingRef.current) return;
        if (confirmed) {
            ++draftRevisionRef.current;
            setDraftCuentas(prev => prev.filter(c => c.id !== cuentaId));
            setDraftDetallesPorCuenta(prev => {
                const next = { ...prev };
                delete next[cuentaId];
                return next;
            });
            setHasUnsavedChanges(true);
        }
    };

    // --- AGREGAR PRODUCTOS CHECKLIST DRAFT ---
    const handleOpenAddItem = (cuentaId) => {
        if (savingRef.current) return;
        setSelectedCuentaId(cuentaId);
        setBusquedaProducto('');
        setFiltroCategoria('');
        setProductosSeleccionados({});
        setShowAddItemModal(true);
    };

    const toggleProductoChecklist = (id_producto) => {
        setProductosSeleccionados(prev => {
            const current = { ...prev };
            if (current[id_producto]) {
                delete current[id_producto];
            } else {
                current[id_producto] = { cantidad: 1, comentario: '' };
            }
            return current;
        });
    };

    const clearChecklist = () => {
        setProductosSeleccionados({});
    };

    const updateChecklistCount = (id_producto, delta) => {
        setProductosSeleccionados(prev => {
            const current = { ...prev };
            if (!current[id_producto]) return current;

            current[id_producto] = { ...current[id_producto] };
            const newCount = current[id_producto].cantidad + delta;

            if (newCount <= 0) {
                delete current[id_producto];
            } else {
                current[id_producto].cantidad = newCount;
            }
            return current;
        });
    };

    const setChecklistCount = (id_producto, countStr) => {
        setProductosSeleccionados(prev => {
            const current = { ...prev };
            if (!current[id_producto]) return current;

            current[id_producto] = { ...current[id_producto] };

            if (countStr === '') {
                current[id_producto].cantidad = '';
                return current;
            }

            const newCount = parseInt(countStr);
            if (!isNaN(newCount)) {
                current[id_producto].cantidad = newCount;
            }
            return current;
        });
    };

    const updateChecklistComment = (id_producto, comentario) => {
        setProductosSeleccionados(prev => {
            const current = { ...prev };
            if (current[id_producto]) {
                current[id_producto] = { ...current[id_producto], comentario };
            }
            return current;
        });
    };

    const handleAddMultipleItems = () => {
        if (savingRef.current) return;
        const items = Object.entries(productosSeleccionados).filter(([, data]) => data.cantidad !== '' && parseInt(data.cantidad) > 0);
        if (items.length === 0) return;
        ++draftRevisionRef.current;

        const nuevosDetalles = items.map(([id_producto, data]) => {
            const prod = productos.find(p => p.id === parseInt(id_producto));
            return {
                id: generateTempId(),
                cuenta: { id: selectedCuentaId },
                producto: prod,
                cantidad: parseInt(data.cantidad),
                subtotal: prod ? prod.precio * parseInt(data.cantidad) : 0,
                comentario: data.comentario,
                cantidad_entregada: 0,
                created_at: new Date().toISOString(), // Simulates created timing for Extras splitting
                isNew: true
            };
        });

        setDraftDetallesPorCuenta(prev => {
            const next = { ...prev };
            const actuales = next[selectedCuentaId] || [];
            next[selectedCuentaId] = [...actuales, ...nuevosDetalles];
            recalcularTotalesLocales(selectedCuentaId, next[selectedCuentaId]);
            return next;
        });

        setHasUnsavedChanges(true);
        setShowAddItemModal(false);
        showSuccess(`${items.length} productos marcados en el borrador`);
    };

    // --- MODIFICAR PRODUCTOS EN LA CUENTA DRAFT ---
    const handleCambiarCantidadDetalle = async (detalleId, nuevaCantidad) => {
        if (savingRef.current) return;
        const isActive = captureAction();
        if (!isActive()) return;
        const todosLosDetallesDraft = draftCuentas.flatMap(c => draftDetallesPorCuenta[c.id] || []);
        const detalle = todosLosDetallesDraft.find(d => d.id === detalleId);

        if (!detalle) return;

        if (nuevaCantidad <= 0) {
            const confirmed = await showConfirm('¿Deseas quitar este producto de la cuenta en tu borrador?');
            if (!isActive()) return;
            if (confirmed) {
                handleDeleteDetalle(detalleId);
            }
            return;
        }

        ++draftRevisionRef.current;
        setDraftDetallesPorCuenta(prev => {
            const next = { ...prev };
            const cuentaId = detalle.cuenta.id;
            const detalles = [...(next[cuentaId] || [])];
            const dIndex = detalles.findIndex(d => d.id === detalleId);

            if (dIndex === -1) return next;

            // Extra splitting logic for late additions to initial orders
            if (!detalle.isNew && nuevaCantidad > detalle.cantidad && getClasificacionDetalle(detalle) === 'Pedido Inicial') {
                const extrasInSameCuenta = detalles.filter(d =>
                    d.producto?.id === detalle.producto?.id && getClasificacionDetalle(d) === 'Extras'
                );

                const increment = nuevaCantidad - detalle.cantidad;

                if (extrasInSameCuenta.length > 0) {
                    // Sum to existing Extra
                    const extIdx = detalles.findIndex(d => d.id === extrasInSameCuenta[0].id);
                    const oldExt = detalles[extIdx];
                    detalles[extIdx] = {
                        ...oldExt,
                        cantidad: oldExt.cantidad + increment,
                        subtotal: oldExt.producto.precio * (oldExt.cantidad + increment),
                        isModified: !oldExt.isNew
                    };
                } else {
                    // Create new Extra
                    const extraDetalle = {
                        ...detalle,
                        id: generateTempId(),
                        cantidad: increment,
                        subtotal: detalle.producto.precio * increment,
                        created_at: new Date().toISOString(),
                        isNew: true,
                        isModified: false
                    };
                    detalles.push(extraDetalle);
                }
            } else {
                // Just modify
                detalles[dIndex] = {
                    ...detalle,
                    cantidad: nuevaCantidad,
                    subtotal: detalle.producto.precio * nuevaCantidad,
                    isModified: !detalle.isNew
                };
            }

            next[cuentaId] = detalles;
            recalcularTotalesLocales(cuentaId, next[cuentaId]);
            return next;
        });

        setHasUnsavedChanges(true);
    };

    const handleDeleteDetalle = async (detalleId) => {
        if (savingRef.current) return;
        ++draftRevisionRef.current;
        setDraftDetallesPorCuenta(prev => {
            const next = { ...prev };
            for (const cuentaId in next) {
                const oldLen = next[cuentaId].length;
                next[cuentaId] = next[cuentaId].filter(d => d.id !== detalleId);
                if (next[cuentaId].length !== oldLen) {
                    recalcularTotalesLocales(cuentaId, next[cuentaId]);
                    break;
                }
            }
            return next;
        });
        setHasUnsavedChanges(true);
    };

    // ------------------------------------
    // Agrupa cambios de entrega para sincronizarlos con el servidor.
    // ------------------------------------
    const handleEntregarItem = (detalleId, nuevaCantidad) => {
        if (savingRef.current) return;
        if (detalleId > 0) {
            ++draftRevisionRef.current;
            deliveryPendingMap.current[detalleId] = nuevaCantidad;

            setDraftDetallesPorCuenta(prev => {
                const next = { ...prev };
                for (const cuentaId in next) {
                    const detalles = next[cuentaId];
                    const idx = detalles?.findIndex(d => d.id === detalleId);
                    if (idx !== -1 && idx !== undefined) {
                        const updated = [...detalles];
                        updated[idx] = {
                            ...updated[idx],
                            cantidad_entregada: nuevaCantidad
                        };
                        next[cuentaId] = updated;
                        break;
                    }
                }
                return next;
            });

            if (deliveryFlushTimeout.current) {
                clearTimeout(deliveryFlushTimeout.current);
            }
            deliveryFlushTimeout.current = setTimeout(() => {
                flushDeliveryChanges();
            }, 600);
        }
    };

    // Envía todos los cambios de entrega acumulados al servidor en una sola llamada
    const flushDeliveryChanges = useCallback(async () => {
        if (deliveryFlushTimeout.current) {
            clearTimeout(deliveryFlushTimeout.current);
            deliveryFlushTimeout.current = null;
        }
        const snapshotEntries = Object.entries(deliveryPendingMap.current);
        const items = snapshotEntries.map(([id, cantidad_entregada]) => ({
            id: Number(id),
            cantidad_entregada,
        }));
        if (!items.length) {
            await deliveryRequest.current;
            return Object.keys(deliveryPendingMap.current).length === 0;
        }

        let succeeded = false;
        const run = deliveryRequest.current.then(async () => {
            try {
                await bulkUpdateEntrega(items);
                // Solo limpiar las claves confirmadas que no hayan sido modificadas nuevamente mientras se enviaba
                for (const [key, sentQty] of snapshotEntries) {
                    if (deliveryPendingMap.current[key] === sentQty) {
                        delete deliveryPendingMap.current[key];
                    }
                }
                succeeded = true;
            } catch (err) {
                console.error('Error al sincronizar entregas:', err);
                // Conservar los cambios pendientes para reintentar
                for (const [key, sentQty] of snapshotEntries) {
                    if (!(key in deliveryPendingMap.current)) {
                        deliveryPendingMap.current[key] = sentQty;
                    }
                }
                deliveryErrorHandler.current?.(err, 'Error al guardar entregas. Puedes reintentar antes de salir.');
                succeeded = false;
            }
        });
        deliveryRequest.current = run;
        await run;
        return succeeded && Object.keys(deliveryPendingMap.current).length === 0;
    }, []);

    useEffect(() => {
        return () => {
            deliveryErrorHandler.current = null;
            void flushDeliveryChanges();
        };
    }, [flushDeliveryChanges]);

    useEffect(() => {
        deliveryErrorHandler.current = showError;
    }, [showError]);

    const navigateBack = async () => {
        const isActive = captureAction();
        if (!isActive()) return;
        // En modo entrega, confirmar que todos los cambios pendientes se hayan guardado antes de salir
        if (viewMode === 'deliver') {
            const synced = await flushDeliveryChanges();
            if (!isActive()) return;
            if (!synced) {
                const forceLeave = await showConfirm(
                    'No se pudieron sincronizar algunas entregas pendientes. ¿Deseas salir de todas formas y perder esos cambios?',
                    {
                        confirmVariant: 'danger',
                        confirmText: 'Salir sin Guardar Entregas',
                        cancelText: 'Quedarse y Reintentar',
                    }
                );
                if (!isActive()) return;
                if (!forceLeave) return;
                deliveryPendingMap.current = {};
            }
        }

        if (hasUnsavedChanges) {
            const confirmed = await showConfirm('Tienes cambios sin guardar. ¿Deseas salir de todas formas y perderlos?', {
                confirmVariant: 'danger',
                confirmText: 'Salir y Perder Cambios'
            });
            if (!isActive()) return;
            if (!confirmed) return;
        }

        const returnPath = location.state?.from || (window.location.pathname.startsWith('/admin') ? '/admin/ventas' : '/mesero/mesas');
        navigate(returnPath);
    };

    const totalPedido = draftCuentas.reduce((sum, c) => sum + Number(c.total || 0), 0);

    const normalizeText = (text) => text ? text.toString().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() : '';

    const productosFiltrados = productos
        .filter(p => {
            if (!busquedaProducto || !busquedaProducto.trim()) return true;
            const terms = normalizeText(busquedaProducto.trim()).split(/\s+/);
            const target = `${normalizeText(p.nombre)} ${normalizeText(p.descripcion)} ${normalizeText(p.categoria?.nombre)}`;
            return terms.every(term => target.includes(term));
        })
        .filter(p => {
            if (!filtroCategoria) return true;
            return p.categoria?.id === parseInt(filtroCategoria);
        })
        .sort((a, b) => {
            if (a.disponible !== b.disponible) return a.disponible ? -1 : 1;
            const popA = Number(a.total_solicitado || 0);
            const popB = Number(b.total_solicitado || 0);
            if (popB !== popA) return popB - popA;
            return (a.nombre || '').localeCompare(b.nombre || '');
        });

    const getClasificacionDetalle = (detalle) => {
        const cuenta = draftCuentas.find(c => c.id === detalle.cuenta?.id) || cuentas.find(c => c.id === detalle.cuenta?.id);
        if (cuenta && cuenta.isNew) return 'Pedido Inicial';
        if (detalle.isNew) return 'Extras';

        if (!detalle.created_at || !detalle.cuenta) return 'Pedido Inicial';
        const todosLosDetalles = draftDetallesPorCuenta[detalle.cuenta.id] || [];
        if (todosLosDetalles.length === 0) return 'Pedido Inicial';

        const oldestTime = Math.min(...todosLosDetalles.map(d => new Date(d.created_at || Date.now()).getTime()));
        const detalleCreation = new Date(detalle.created_at).getTime();

        // 2000 ms (2 segundos) de tolerancia máxima para absorber el tiempo de ejecución en la Base de Datos del insert del lote original.
        return (detalleCreation - oldestTime) > 2000 ? 'Extras' : 'Pedido Inicial';
    };

    // ----- PAYMENT HANDLING -----

    const handleOpenPaymentModal = (cuentaId) => {
        if (savingRef.current) return;
        let totalCuentaVal = 0;
        if (cuentaId === 'ALL') {
            const unpaid = draftCuentas.filter(c => !c.estado || c.estado.id !== 3);
            totalCuentaVal = unpaid.reduce((sum, c) => sum + Number(c.total || 0), 0);
        } else {
            const cuenta = draftCuentas.find(c => c.id === cuentaId) || cuentas.find(c => c.id === cuentaId);
            totalCuentaVal = Number(cuenta?.total || 0);
        }

        setPaymentData({
            cuentaId,
            tipo_pago: 'Efectivo',
            monto_pagado: '',
            monto_cambio: 0,
            monto_efectivo_recibido: '',
            monto_qr_transferido: '',
            comprobantes: [],
            qrUrl: getQRUrl(),
            totalCuenta: totalCuentaVal
        });
        paymentIdempotencyKeyRef.current = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `pay-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        setShowPaymentModal(true);
    };

    const handleClosePaymentModal = () => {
        if (savingRef.current) return;
        paymentIdempotencyKeyRef.current = null;
        setShowPaymentModal(false);
    };

    const handlePaymentDataChange = (field, value) => {
        setPaymentData(prev => {
            const next = { ...prev, [field]: value };

            if (next.tipo_pago === 'Efectivo') {
                if (field === 'monto_pagado') {
                    const paid = Number(value);
                    next.monto_cambio = paid > prev.totalCuenta ? paid - prev.totalCuenta : 0;
                }
            } else if (field === 'tipo_pago' && value === 'QR') {
                next.monto_pagado = prev.totalCuenta;
                next.monto_cambio = 0;
            } else if (field === 'tipo_pago' && value === 'Mixto') {
                next.monto_efectivo_recibido = '';
                next.monto_qr_transferido = '';
                next.monto_cambio = 0;
                next.monto_pagado = '';
            } else if (next.tipo_pago === 'Mixto') {
                const totalReq = prev.totalCuenta || 0;
                if (field === 'monto_efectivo_recibido') {
                    if (value === '') {
                        next.monto_efectivo_recibido = '';
                        next.monto_qr_transferido = '';
                    } else {
                        const ef = Number(value);
                        if (!isNaN(ef)) {
                            next.monto_efectivo_recibido = value;
                            const remaining = totalReq - ef;
                            next.monto_qr_transferido = remaining > 0 ? Number(remaining.toFixed(2)) : 0;
                        }
                    }
                } else if (field === 'monto_qr_transferido') {
                    if (value === '') {
                        next.monto_qr_transferido = '';
                        next.monto_efectivo_recibido = '';
                    } else {
                        const qr = Number(value);
                        if (!isNaN(qr)) {
                            const qrLim = qr > totalReq ? totalReq : qr;
                            next.monto_qr_transferido = qrLim;
                            const remaining = totalReq - qrLim;
                            next.monto_efectivo_recibido = remaining > 0 ? Number(remaining.toFixed(2)) : 0;
                        }
                    }
                }
                const efVal = Number(next.monto_efectivo_recibido) || 0;
                const qrVal = Number(next.monto_qr_transferido) || 0;
                const totalRecibido = efVal + qrVal;
                next.monto_pagado = totalRecibido;
                next.monto_cambio = totalRecibido > totalReq ? Number((totalRecibido - totalReq).toFixed(2)) : 0;
            }

            return next;
        });
    };

    const handleProcessPayment = async () => {
        if (savingRef.current) return;
        const gen = loadGenerationRef.current;
        const submittedRevision = draftRevisionRef.current;
        const isActive = captureAction();
        if (!isActive()) return;
        if (paymentData.tipo_pago === 'Mixto') {
            const qrAmt = Number(paymentData.monto_qr_transferido) || 0;
            const totalReq = Number(paymentData.totalCuenta) || 0;
            const efRecibido = Number(paymentData.monto_efectivo_recibido) || 0;
            const cambio = Number(paymentData.monto_cambio) || 0;
            const efNeto = Math.max(0, Number((efRecibido - cambio).toFixed(2)));

            if (qrAmt > (totalReq + 0.001)) {
                showError('El monto transferido por QR no puede ser mayor al total de la cuenta.');
                return;
            }
            if (Math.abs((qrAmt + efNeto) - totalReq) > 0.01) {
                showError(`En Pago Mixto, la suma de QR (Bs. ${qrAmt.toFixed(2)}) y Efectivo neto (Bs. ${efNeto.toFixed(2)}) debe ser exactamente igual al total de la cuenta (Bs. ${totalReq.toFixed(2)}).`);
                return;
            }
        } else if (paymentData.tipo_pago === 'Efectivo') {
            const efVal = Number(paymentData.monto_pagado) || 0;
            const totalReq = paymentData.totalCuenta || 0;
            if ((efVal + 0.001) < totalReq) {
                showError(`El monto pagado en efectivo (Bs. ${efVal.toFixed(2)}) es menor al total de la cuenta (Bs. ${totalReq.toFixed(2)}).`);
                return;
            }
        }

        try {
            beginSaving();
            let targetCuentaId = paymentData.cuentaId;
            let currentCuentas = cuentas;

            if (hasUnsavedChanges) {
                const saveRes = await handleGuardarCambios(true);
                if (!isActive()) return;
                if (!saveRes || !saveRes.success) {
                    showError('No se pudo guardar el pedido antes de procesar el cobro. Verifica los datos e intenta nuevamente.');
                    return;
                }
                currentCuentas = saveRes.cuentasData;
                targetCuentaId = saveRes.cuentaIdMap[targetCuentaId] ?? targetCuentaId;
            }

            const unpaid = currentCuentas.filter(c => c.estado?.id !== 3 && (
                targetCuentaId === 'ALL' || c.id === targetCuentaId
            ));
            if (!unpaid.length) {
                setShowPaymentModal(false);
                showError('No hay cuentas pendientes de cobro.');
                return;
            }

            const refreshedTotal = unpaid.reduce((sum, c) => sum + Number(c.total || 0), 0);
            if (Math.round(refreshedTotal * 100) !== Math.round(paymentData.totalCuenta * 100)) {
                setPaymentData(prev => ({
                    ...prev,
                    cuentaId: targetCuentaId,
                    totalCuenta: refreshedTotal,
                    monto_pagado: prev.tipo_pago === 'QR' ? refreshedTotal : '',
                    monto_cambio: 0,
                    monto_efectivo_recibido: '',
                    monto_qr_transferido: ''
                }));
                showError('El total cambió al guardar el pedido. Revisa el nuevo importe antes de cobrar.');
                return;
            }

            const paymentKey = paymentIdempotencyKeyRef.current || (
                typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                    ? crypto.randomUUID()
                    : `pay-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
            );
            paymentIdempotencyKeyRef.current = paymentKey;

            if (targetCuentaId === 'ALL') {
                const isMixto = paymentData.tipo_pago === 'Mixto';
                const payload = {
                    tipo_pago: paymentData.tipo_pago,
                    expected_total: refreshedTotal,
                    monto_pagado: Number(paymentData.monto_pagado) || refreshedTotal,
                    monto_cambio: Number(paymentData.monto_cambio) || 0,
                    comprobantes: paymentData.comprobantes,
                    ...(isMixto && {
                        monto_qr: Number(paymentData.monto_qr_transferido) || 0,
                        monto_efectivo: Number(paymentData.monto_efectivo_recibido) || 0,
                    }),
                };
                await cobrarTodoPedido(pedido?.id ?? Number(id), payload, paymentKey);
                if (!isActive()) return;
                showSuccess('Pago registrado y cuentas cerradas correctamente.');
            } else {
                const isMixto = paymentData.tipo_pago === 'Mixto';
                const qrAmt = isMixto ? Number(paymentData.monto_qr_transferido) || 0 : 0;
                const efectivoRecibido = isMixto ? Number(paymentData.monto_efectivo_recibido) || 0 : 0;

                const payload = {
                    id_estado: 3,
                    expected_total: Number(unpaid[0].total),
                    tipo_pago: paymentData.tipo_pago,
                    monto_pagado: Number(paymentData.monto_pagado),
                    monto_cambio: Number(paymentData.monto_cambio),
                    comprobantes: paymentData.comprobantes,
                    ...(isMixto && { monto_qr: qrAmt, monto_efectivo: efectivoRecibido })
                };
                await updateCuenta(targetCuentaId, payload, paymentKey);
                if (!isActive()) return;
                showSuccess('Pago registrado y cuenta cerrada correctamente.');
            }

            paymentIdempotencyKeyRef.current = null;
            setShowPaymentModal(false);
            await loadData({ refresh: true, expectedGeneration: gen, submittedRevision });
        } catch (err) {
            if (!isActive()) return;
            console.error(err);
            showError(err, 'Error al procesar el pago. Revisa que el pedido y la cuenta estén guardados antes de cobrar.');
            if (err?.response?.status === 409) {
                paymentIdempotencyKeyRef.current = null;
                setShowPaymentModal(false);
                await loadData({ refresh: true, expectedGeneration: gen, submittedRevision });
                if (!isActive()) return;
            }
        } finally {
            if (isActive()) endSaving();
        }
    };

    // ----- WHATSAPP SHARING -----

    const handleOpenWhatsappModal = () => {
        setWhatsappPhone('');
        setShowWhatsappModal(true);
    };

    const handleCloseWhatsappModal = () => {
        setShowWhatsappModal(false);
    };

    const handleShareWhatsapp = async () => {
        const isActive = captureAction();
        if (!isActive()) return;
        const localDigits = String(whatsappPhone || '').replace(/\D/g, '').replace(/^591/, '');
        if (localDigits.length < 7) {
            showError('Por favor ingresa un número de celular válido.');
            return;
        }

        try {
            beginSaving();
            const pdfUrl = await generateWhatsAppPdf(id);
            if (!isActive()) return;

            const cleanPhone = `591${localDigits}`;

            const message = encodeURIComponent(`¡Hola! 👋 Aquí tienes el detalle de tu cuenta de la cafetería. Puedes revisarlo en el siguiente enlace:\n\n${pdfUrl}\n\n¡Gracias por tu visita!`);
            const waUrl = `https://wa.me/${cleanPhone}?text=${message}`;

            window.open(waUrl, '_blank');
            setShowWhatsappModal(false);
            showSuccess('Redirigiendo a WhatsApp...');
        } catch (err) {
            if (!isActive()) return;
            console.error(err);
            showError(err, 'Error al generar el PDF del pedido.');
        } finally {
            if (isActive()) endSaving();
        }
    };

    return {
        pedido,
        cuentas: draftCuentas,
        detallesPorCuenta: draftDetallesPorCuenta,
        productos, productosFiltrados, categorias, totalPedido,
        mesas, occupiedMesaIds, handleChangeMesa,
        viewMode, getClasificacionDetalle,
        loading, error, saving,
        hasUnsavedChanges, handleGuardarCambios, handleCancelarCambios,
        showAddCuentaModal, setShowAddCuentaModal,
        showAddItemModal, setShowAddItemModal,
        nombreCliente, setNombreCliente,
        asignarNombre, setAsignarNombre,
        busquedaProducto, setBusquedaProducto,
        filtroCategoria, setFiltroCategoria,
        productosSeleccionados, toggleProductoChecklist, clearChecklist, updateChecklistCount, setChecklistCount, updateChecklistComment,
        handleAddCuenta, handleDeleteCuenta,
        isAdmin, canDeleteCuenta,
        handleOpenAddItem, handleAddMultipleItems,
        handleCambiarCantidadDetalle, handleDeleteDetalle, handleEntregarItem,
        handleTerminarPedido, handleCancelarPedido, confirmCancelarPedido, navigateBack,
        showJustificativoModal, setShowJustificativoModal,
        justificativoText, setJustificativoText,
        toast, confirm, hideToast,
        showPaymentModal, setShowPaymentModal,
        paymentData, setPaymentData,
        handleOpenPaymentModal,
        handleClosePaymentModal,
        handlePaymentDataChange,
        handleProcessPayment,
        showWhatsappModal, setShowWhatsappModal,
        whatsappPhone, setWhatsappPhone,
        handleOpenWhatsappModal,
        handleCloseWhatsappModal,
        handleShareWhatsapp
    };
};
