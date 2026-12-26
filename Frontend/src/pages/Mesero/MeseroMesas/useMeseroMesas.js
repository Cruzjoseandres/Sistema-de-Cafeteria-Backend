import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAllMesas } from '../../../../services/MesaService';
import { createPedido, getAllPedidos } from '../../../../services/PedidoService';
import { useNotification } from '../../../../hooks/useNotification';
import { getUserFromToken, getUserInfo } from '../../../../utils/TokenUtilities';
import { comparePendingDeliveryOrders } from '../pendingDeliverySort';

export const useMeseroMesas = () => {
    const navigate = useNavigate();
    const [mesas, setMesas] = useState([]);
    const [pedidosActivos, setPedidosActivos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [filtroEntrega, setFiltroEntrega] = useState('todos');

    // Modales
    const [showCrearPedidoModal, setShowCrearPedidoModal] = useState(false);
    const [mesaSeleccionada, setMesaSeleccionada] = useState('');
    const [filtroMisPedidos, setFiltroMisPedidos] = useState(() => {
        const saved = localStorage.getItem('filtroMisPedidos');
        try {
            const filter = JSON.parse(saved);
            return typeof filter === 'boolean' ? filter : true;
        } catch {
            return true;
        }
    });

    const [isSubmitting, setIsSubmitting] = useState(false);
    const { toast, hideToast, showSuccess, showError } = useNotification();
    const currentUserId = getUserFromToken()?.sub ?? getUserInfo()?.id;

    const loadData = useCallback(async () => {
        try {
            setLoading(true);
            const [mesasData, pedidosData] = await Promise.all([
                getAllMesas(),
                getAllPedidos({ soloActivos: true })
            ]);
            setMesas(mesasData);
            setPedidosActivos(pedidosData.filter(p => [1, 2].includes(p.estado?.id) || p.estado?.nombre === 'ACTIVO'));
            setError(null);
        } catch (err) {
            console.error('Error al cargar datos:', err);
            setError('Error al cargar los datos');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const handleCrearPedido = async () => {
        if (isSubmitting) return;
        setIsSubmitting(true);
        try {
            const pedido = await createPedido({
                id_mesa: null,
                id_usuario: currentUserId,
            });
            setShowCrearPedidoModal(false);
            showSuccess(`Pedido #${pedido.id} abierto (Sin mesa asignada)`);
            const basePath = window.location.pathname.startsWith('/admin') ? '/admin' : '/mesero';
            navigate(`${basePath}/pedido/${pedido.id}`, { state: { from: window.location.pathname } });
        } catch (err) {
            console.error(err);
            showError(err, 'Error al crear el pedido');
        } finally {
            setIsSubmitting(false);
        }
    };

    // Buscador
    const [filtroBusqueda, setFiltroBusqueda] = useState('');

    const setFiltroMisPedidosPersistent = (value) => {
        setFiltroMisPedidos(value);
        localStorage.setItem('filtroMisPedidos', JSON.stringify(value));
    };

    const handleAbrirPedido = (pedido, mode = 'edit') => {
        const basePath = window.location.pathname.startsWith('/admin') ? '/admin' : '/mesero';
        navigate(`${basePath}/pedido/${pedido.id}?mode=${mode}`, { state: { from: window.location.pathname } });
    };

    const mesasDisponibles = mesas.filter(m => {
        if (m.es_juntada) return true;
        return !pedidosActivos.some(p => p.mesa?.id === m.id);
    });

    const tieneEntregaPendiente = p => Number(p.items_pendientes_entrega) > 0 || p.tiene_entrega_pendiente === true;
    const pendientesEntregaCount = pedidosActivos.filter(p =>
        (!filtroMisPedidos || p.usuario?.id === currentUserId) && tieneEntregaPendiente(p)
    ).length;

    const pedidosActivosFiltrados = pedidosActivos.filter(p => {
        if (filtroMisPedidos && p.usuario?.id !== currentUserId) return false;
        if (filtroEntrega === 'pendientes' && !tieneEntregaPendiente(p)) return false;
        
        if (filtroBusqueda.trim() !== '') {
            const query = filtroBusqueda.toLowerCase();
            const esMesa = (!p.mesa || p.mesa?.numero === null || p.mesa?.numero === undefined)
                ? ('sin mesa'.includes(query) || 'sin'.includes(query))
                : p.mesa?.numero?.toString().includes(query) || (p.mesa?.es_juntada && 'juntada'.includes(query));
            const esPedido = p.id?.toString().includes(query);
            // Search multiple accounts if they exist
            const coincidenciaCuenta = p.cuentas?.some(c => c.nombre_cliente?.toLowerCase().includes(query));
            
            if (!esMesa && !esPedido && !coincidenciaCuenta) {
                return false;
            }
        }
        return true;
    });
    if (filtroEntrega === 'pendientes') {
        pedidosActivosFiltrados.sort(comparePendingDeliveryOrders);
    }

    return {
        toast, hideToast,
        mesas, pedidosActivos, pedidosActivosFiltrados, loading, error, isSubmitting,
        showCrearPedidoModal, setShowCrearPedidoModal,
        mesaSeleccionada, setMesaSeleccionada, mesasDisponibles,
        filtroMisPedidos, setFiltroMisPedidos: setFiltroMisPedidosPersistent,
        filtroBusqueda, setFiltroBusqueda,
        filtroEntrega, setFiltroEntrega, pendientesEntregaCount,
        handleCrearPedido, handleAbrirPedido
    };
};
