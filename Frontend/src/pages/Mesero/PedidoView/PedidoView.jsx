import SegmentedControl from '../../../components/ui/SegmentedControl';
import ProductPhoto from '../../../components/ui/ProductPhoto';
import { useState, useMemo } from 'react';
import { Container, Badge, Spinner, Alert, Row, Col, Button, Modal, Form, Accordion, InputGroup } from '../../../components/ui/CafePrimitives';
import { usePedidoView } from './usePedidoView';
import NotificationToast from '../../../components/NotificationToast';
import ConfirmModal from '../../../components/ConfirmModal';


const PedidoView = () => {
    const {
        pedido, cuentas, detallesPorCuenta, productos, productosFiltrados, categorias, totalPedido,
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
        canDeleteCuenta,
        handleOpenAddItem, handleAddMultipleItems,
        handleCambiarCantidadDetalle, handleDeleteDetalle, handleEntregarItem,
        handleTerminarPedido, handleCancelarPedido, confirmCancelarPedido, navigateBack,
        showJustificativoModal, setShowJustificativoModal,
        justificativoText, setJustificativoText,
        toast, confirm, hideToast,
        showPaymentModal,
        paymentData,
        handleOpenPaymentModal,
        handleClosePaymentModal,
        handlePaymentDataChange,
        handleProcessPayment,
        showWhatsappModal,
        whatsappPhone, setWhatsappPhone,
        handleOpenWhatsappModal,
        handleCloseWhatsappModal,
        handleShareWhatsapp
    } = usePedidoView();

    const isPedidoCompletado = pedido?.estado?.id === 3 || pedido?.estado?.nombre === 'INACTIVO' || pedido?.estado?.nombre === 'COMPLETADO' || pedido?.estado?.nombre === 'PAGADO';
    const isReadOnly = viewMode === 'view' || isPedidoCompletado;
    const isDeliver = viewMode === 'deliver' && !isPedidoCompletado;
    const isEdit = viewMode === 'edit' && !isPedidoCompletado;
    const displayMode = isPedidoCompletado || isReadOnly ? 'view' : viewMode;
    const modeBadge = {
        view: { label: 'VISUALIZACIÓN', bg: 'secondary' },
        deliver: { label: 'ENTREGA', bg: 'success' },
        edit: { label: 'EDICIÓN', bg: 'warning' }
    }[displayMode];

    const [subViewType, setSubViewType] = useState('cuentas'); // 'cuentas' | 'totales'
    const [mobileTab, setMobileTab] = useState('menu'); // 'menu' | 'seleccionados'

    // Lista y totales de productos seleccionados en el modal de checklist
    const listaSeleccionados = useMemo(() => {
        if (!productos || !productosSeleccionados) return [];
        return Object.entries(productosSeleccionados).map(([idStr, data]) => {
            const prod = (productos || []).find(p => p.id === parseInt(idStr));
            if (!prod) return null;
            return {
                producto: prod,
                cantidad: parseInt(data.cantidad) || 1,
                comentario: data.comentario || ''
            };
        }).filter(Boolean);
    }, [productos, productosSeleccionados]);

    const totalSeleccionados = useMemo(() => {
        return listaSeleccionados.reduce((sum, item) => sum + (item.cantidad * parseFloat(item.producto?.precio || 0)), 0);
    }, [listaSeleccionados]);

    // Lógica para la agrupación por Totales de Productos
    const todosLosDetalles = Object.values(detallesPorCuenta || {}).flat();
    const inicialesTotales = todosLosDetalles.filter(d => getClasificacionDetalle(d) === 'Pedido Inicial');
    const extrasTotales = todosLosDetalles.filter(d => getClasificacionDetalle(d) === 'Extras');

    const agruparDetallesPorProducto = (lista) => {
        const grupos = {};
        lista.forEach(det => {
            const key = det.producto?.id || det.producto?.nombre || 'sin-producto';
            if (!grupos[key]) {
                grupos[key] = {
                    key: String(key),
                    id_producto: det.producto?.id,
                    producto: det.producto,
                    cantidadTotal: 0,
                    cantidadEntregada: 0,
                    totalPrecio: 0,
                    detalles: []
                };
            }
            grupos[key].cantidadTotal += Number(det.cantidad || 0);
            grupos[key].cantidadEntregada += Number(det.cantidad_entregada || 0);
            const subtotal = Number(det.subtotal || det.total || (det.cantidad * (det.precio_unitario || det.producto?.precio || 0)) || 0);
            grupos[key].totalPrecio += subtotal;
            grupos[key].detalles.push(det);
        });
        return Object.values(grupos);
    };

    const handleEntregarGrupoToggle = (grupo) => {
        const isCompletado = grupo.cantidadEntregada === grupo.cantidadTotal;
        grupo.detalles.forEach(det => {
            const currentEntregada = Number(det.cantidad_entregada ?? 0);
            const targetEntregada = isCompletado ? 0 : Number(det.cantidad || 0);
            if (currentEntregada !== targetEntregada) {
                handleEntregarItem(det.id, targetEntregada);
            }
        });
    };

    const handleEntregarGrupoDelta = (grupo, delta) => {
        if (delta > 0) {
            const target = grupo.detalles.find(d => Number(d.cantidad_entregada ?? 0) < Number(d.cantidad || 0));
            if (target) {
                handleEntregarItem(target.id, Number(target.cantidad_entregada ?? 0) + 1);
            }
        } else if (delta < 0) {
            for (let i = grupo.detalles.length - 1; i >= 0; i--) {
                const target = grupo.detalles[i];
                if (Number(target.cantidad_entregada ?? 0) > 0) {
                    handleEntregarItem(target.id, Number(target.cantidad_entregada ?? 0) - 1);
                    break;
                }
            }
        }
    };

    const renderVistaTotales = () => (
        <div className="fade-in">
            {[
                { titulo: 'Pedido Inicial', grupos: agruparDetallesPorProducto(inicialesTotales) },
                { titulo: 'Extras', grupos: agruparDetallesPorProducto(extrasTotales) }
            ].map((seccion, sIdx) => seccion.grupos.length > 0 && (
                <div key={sIdx} className="mb-4 border rounded shadow-sm overflow-hidden bg-white">
                    <div className="bg-light border-bottom px-3 py-2 fw-bold text-secondary d-flex align-items-center justify-content-between" style={{ fontSize: '0.95rem' }}>
                        <span className="d-flex align-items-center gap-2 text-dark">
                            <span className="material-symbols-outlined text-primary" style={{ fontSize: '1.3rem' }}>
                                {seccion.titulo === 'Extras' ? 'extension' : 'receipt'}
                            </span>
                            {seccion.titulo}
                        </span>
                        <Badge bg="secondary" className="px-2 py-1 fs-6">
                            {seccion.grupos.reduce((sum, g) => sum + g.cantidadTotal, 0)} unidades
                        </Badge>
                    </div>
                    <div className="d-flex flex-column">
                        {seccion.grupos.map((grupo) => {
                            const isCompletado = grupo.cantidadEntregada === grupo.cantidadTotal;
                            const comentariosGrupo = Array.from(new Set(grupo.detalles.map(d => d.comentario).filter(Boolean)));
                            return isDeliver ? (
                                <div
                                    key={grupo.key}
                                    className={`apple-line-item d-flex align-items-center justify-content-between py-3 px-3 border-bottom ${isCompletado ? 'bg-light' : 'bg-white'}`}
                                    style={{ gap: '12px' }}
                                >
                                    <div className="d-flex align-items-center gap-3 flex-grow-1" style={{ minWidth: 0 }}>
                                        <button
                                            type="button"
                                            className="btn btn-link p-0 border-0 text-decoration-none d-flex align-items-center flex-shrink-0"
                                            onClick={() => handleEntregarGrupoToggle(grupo)}
                                            title={isCompletado ? 'Marcar como pendiente' : 'Entregar todo'}
                                        >
                                            <span
                                                className="material-symbols-outlined"
                                                style={{
                                                    fontSize: '1.7rem',
                                                    color: isCompletado ? '#166534' : '#78716C',
                                                    fontVariationSettings: isCompletado ? "'FILL' 1" : "'FILL' 0",
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                {isCompletado ? 'check_circle' : 'radio_button_unchecked'}
                                            </span>
                                        </button>
                                        <div className="d-flex flex-column" style={{ minWidth: 0 }}>
                                            <span
                                                className={`fw-bold ${isCompletado ? 'text-decoration-line-through text-muted' : 'text-dark'}`}
                                                style={{ fontSize: '1.05rem', wordBreak: 'normal', lineHeight: '1.25' }}
                                            >
                                                {grupo.producto?.nombre}
                                            </span>
                                            <span className="text-muted small mt-1 d-flex align-items-center gap-1">
                                                <span className="material-symbols-outlined" style={{ fontSize: '0.85rem' }}>people</span>
                                                En {grupo.detalles.length} {grupo.detalles.length === 1 ? 'cuenta/registro' : 'cuentas/registros'}
                                            </span>
                                            {comentariosGrupo.length > 0 && (
                                                <div className="mt-1 d-flex flex-wrap gap-1">
                                                    {comentariosGrupo.map((c, idx) => (
                                                        <Badge key={idx} bg="warning" text="dark" className="border border-warning bg-opacity-25 fw-normal px-2 py-1" style={{ fontSize: '0.78rem' }}>
                                                            <span className="fw-semibold">Nota:</span> {c}
                                                        </Badge>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <div className="d-flex align-items-center flex-shrink-0">
                                        <Button
                                            variant="outline-secondary"
                                            size="sm"
                                            className="btn-qty px-2 rounded-start d-flex align-items-center justify-content-center" aria-label="Reducir cantidad entregada"
                                            disabled={grupo.cantidadEntregada <= 0}
                                            onClick={() => handleEntregarGrupoDelta(grupo, -1)}
                                        >
                                            -
                                        </Button>
                                        <div
                                            className="px-2 border-top border-bottom fw-bold bg-light d-flex align-items-center justify-content-center"
                                            style={{ minWidth: '54px', height: '44px', fontSize: '1rem', userSelect: 'none' }}
                                        >
                                            <span className={`${isCompletado ? 'text-success' : 'text-primary'}`}>{grupo.cantidadEntregada}</span>
                                            <span className="text-muted ms-1 fs-6">/ {grupo.cantidadTotal}</span>
                                        </div>
                                        <Button
                                            variant="outline-primary"
                                            size="sm"
                                            className="btn-qty px-2 rounded-end d-flex align-items-center justify-content-center" aria-label="Aumentar cantidad entregada"
                                            disabled={grupo.cantidadEntregada >= grupo.cantidadTotal}
                                            onClick={() => handleEntregarGrupoDelta(grupo, 1)}
                                        >
                                            +
                                        </Button>
                                    </div>
                                </div>
                            ) : (
                                <div
                                    key={grupo.key}
                                    className={`apple-line-item d-flex align-items-center justify-content-between py-3 px-3 border-bottom ${isCompletado && isDeliver ? 'bg-light' : 'bg-white'}`}
                                    style={{ gap: '12px' }}
                                >
                                    <div className="d-flex align-items-center gap-3 flex-grow-1" style={{ minWidth: 0 }}>
                                        <div className="d-flex flex-column" style={{ minWidth: 0 }}>
                                            <span
                                                className="fw-bold text-dark"
                                                style={{ fontSize: '1.05rem', wordBreak: 'normal', lineHeight: '1.25' }}
                                            >
                                                {grupo.producto?.nombre}
                                            </span>
                                            <span className="text-muted small mt-1 d-flex align-items-center gap-1">
                                                <span className="material-symbols-outlined" style={{ fontSize: '0.85rem' }}>people</span>
                                                En {grupo.detalles.length} {grupo.detalles.length === 1 ? 'cuenta/registro' : 'cuentas/registros'}
                                            </span>
                                            {comentariosGrupo.length > 0 && (
                                                <div className="mt-1 d-flex flex-wrap gap-1">
                                                    {comentariosGrupo.map((c, idx) => (
                                                        <Badge key={idx} bg="warning" text="dark" className="border border-warning bg-opacity-25 fw-normal px-2 py-1" style={{ fontSize: '0.78rem' }}>
                                                            <span className="fw-semibold">Nota:</span> {c}
                                                        </Badge>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <div className="d-flex align-items-center gap-3 flex-shrink-0">
                                        <Badge bg="primary" className="fs-6 px-3 py-2 rounded-2">
                                            {grupo.cantidadTotal} {grupo.cantidadTotal === 1 ? 'u.' : 'u.'}
                                        </Badge>
                                        <span className="fw-bold text-dark fs-6 d-none d-sm-inline">
                                            Bs. {grupo.totalPrecio.toFixed(2)}
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            ))}
            {inicialesTotales.length === 0 && extrasTotales.length === 0 && (
                <div className="text-center py-5 rounded border border-dashed my-2 bg-white">
                    <span className="material-symbols-outlined text-muted" style={{ fontSize: '3rem', opacity: 0.5 }}>restaurant_menu</span>
                    <p className="text-muted mt-2 mb-0">Sin productos registrados en este pedido</p>
                </div>
            )}
        </div>
    );

    if (loading) {
        return (
            <Container className="mt-5 text-center">
                <Spinner animation="border" />
            </Container>
        );
    }

    if (error || !pedido) {
        return (
            <Container className="mt-5">
                <Alert variant="danger">{error || 'Pedido no encontrado'}</Alert>
                <Button variant="secondary" onClick={navigateBack}>Volver a Mesas</Button>
            </Container>
        );
    }

    return (
        <Container fluid className="pedido-view-container p-3 p-md-4">
            <NotificationToast show={toast.show} message={toast.message} variant={toast.variant} onClose={hideToast} />
            <ConfirmModal show={confirm.show} message={confirm.message} onConfirm={confirm.onConfirm} confirmText={confirm.confirmText} confirmVariant={confirm.confirmVariant} />

            {isEdit && hasUnsavedChanges && <div className="apple-unsaved" role="status">
                <strong>Tienes cambios sin guardar</strong>
                <div className="apple-row"><Button variant="secondary" disabled={saving} onClick={handleCancelarCambios}>Descartar cambios</Button>
                    <Button disabled={saving} onClick={() => handleGuardarCambios(false)}>Guardar cambios</Button></div>
            </div>}
            {isEdit && <footer className="apple-order-actions">
                <strong>Total: Bs. {totalPedido.toFixed(2)}</strong>
                <Button variant="secondary" disabled={saving} onClick={() => setShowAddCuentaModal(true)}>+ Cuenta</Button>
                <Button variant="success" disabled={saving || !cuentas.some(c => c.estado?.id !== 3)} onClick={() => handleOpenPaymentModal('ALL')}>Cobrar Todo</Button>
                <Button disabled={saving} onClick={handleTerminarPedido}>Terminar Pedido</Button>
            </footer>}

            <header className="apple-pos-header">
                <div className="apple-row">
                    <button className="apple-icon-button" aria-label="Volver a mesas" onClick={navigateBack}>←</button>
                    <h1>Pedido #{pedido.id}</h1>
                    <span className="apple-badge">{modeBadge.label}</span>
                </div>
                <div className="apple-pos-tools">
                    {isEdit ? <label className="apple-mesa-selector">Mesa
                        <select aria-label="Asignar mesa" value={pedido.mesa?.id || ''} disabled={saving} onChange={event => handleChangeMesa(event.target.value)}>
                            <option value="">Sin Mesa</option>
                            {mesas.map(mesa => <option key={mesa.id} value={mesa.id} disabled={mesa.id !== pedido.mesa?.id && !mesa.es_juntada && mesa.numero !== 0 && occupiedMesaIds?.has(mesa.id)}>
                                {mesa.numero === 0 ? 'Para Llevar' : mesa.es_juntada ? 'Mesa Juntada' : `Mesa ${mesa.numero}`}
                            </option>)}
                        </select>
                    </label> : <span className="apple-badge">{pedido.mesa?.numero == null ? 'Sin Mesa' : pedido.mesa.es_juntada ? 'Mesa Juntada' : `Mesa ${pedido.mesa.numero}`}</span>}
                    {(isReadOnly || isEdit) && <Button variant="secondary" onClick={handleOpenWhatsappModal} disabled={saving}>Compartir por WhatsApp</Button>}
                    {isEdit && <Button variant="outline-danger" onClick={handleCancelarPedido} disabled={saving}>Cancelar Pedido</Button>}
                </div>
            </header>
            {/* ENCABEZADO DE ESTADO CANCELADO */}
            {pedido.estado?.nombre === 'ELIMINADO' && (
                <Alert variant="danger" className="mb-4 d-flex flex-column shadow-sm border-danger">
                    <div className="d-flex align-items-center gap-2 mb-2">
                        <span className="material-symbols-outlined fs-3">warning</span>
                        <h4 className="alert-heading m-0 fw-bold">Pedido Anulado</h4>
                    </div>
                    <p className="mb-0">
                        <strong>Motivo registrado:</strong> {pedido.justificativo_eliminacion || 'Sin justificación'}
                    </p>
                </Alert>
            )}

            {/* CUENTAS Y DETALLES - Sin Card anidada para maximizar el ancho disponible */}
            <div className="mb-4">
                <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom flex-wrap gap-2">
                    <h4 className="mb-0 fw-bold fs-5">
                        {subViewType === 'cuentas' ? 'Cuentas del Pedido' : 'Totales por Productos'}
                    </h4>
                    <div className="d-flex gap-2 flex-wrap align-items-center">
                        {isEdit && !isPedidoCompletado && cuentas.filter(c => !c.estado || c.estado.id !== 3).length > 1 && (
                            <Button variant="success" size="sm" className="d-flex align-items-center gap-1 fw-bold shadow-sm rounded px-3 py-1 text-white" onClick={() => handleOpenPaymentModal('ALL')}>
                                <span className="material-symbols-outlined fs-6">payments</span>
                                Cobrar Todo (Bs. {cuentas.filter(c => !c.estado || c.estado.id !== 3).reduce((sum, c) => sum + Number(c.total||0), 0).toFixed(2)})
                            </Button>
                        )}
                        {isEdit && !isPedidoCompletado && (
                            <Button variant="primary" size="sm" onClick={() => setShowAddCuentaModal(true)} className="d-flex align-items-center gap-1 fw-bold rounded px-3 py-1">
                                <span className="material-symbols-outlined fs-6">person_add</span> Nueva Cuenta
                            </Button>
                        )}
                    </div>
                </div>

                <SegmentedControl value={subViewType} onChange={setSubViewType} options={[{ value: 'cuentas', label: 'Por Cuentas' }, { value: 'totales', label: 'Por Totales' }]} label="Agrupación del pedido" />

                {cuentas.length === 0 ? (
                    <div className="py-5 text-center px-3 bg-white rounded border shadow-sm">
                        <span className="material-symbols-outlined text-muted mb-3" style={{ fontSize: '4rem', opacity: 0.5 }}>receipt_long</span>
                        <h5 className="text-muted">No hay cuentas activas</h5>
                        <p className="text-muted mb-0">Comienza creando una cuenta para agregar productos al pedido.</p>
                    </div>
                ) : (subViewType === 'cuentas') ? (
                    <Accordion defaultActiveKey={cuentas.map((_, i) => String(i))} alwaysOpen className="custom-accordion">
                        {cuentas.map((cuenta, index) => {
                            const detalles = detallesPorCuenta[cuenta.id] || [];
                            return (
                                <Accordion.Item eventKey={String(index)} key={cuenta.id} className="mb-3 border rounded shadow-sm overflow-hidden">
                                    <Accordion.Header>
                                        <div className="cuenta-heading d-flex justify-content-between gap-2 w-100 me-2 align-items-center">
                                            <span className="cuenta-heading d-flex align-items-center gap-2 fs-5">
                                                <span className="material-symbols-outlined text-primary" style={{ fontSize: '1.4rem' }}>person</span>
                                                <strong className="cuenta-heading text-truncate">{cuenta.nombre_cliente}</strong>
                                            </span>
                                            <Badge bg="primary" className="fs-6 py-2 px-3 flex-shrink-0">
                                                Bs. {Number(cuenta.total || 0).toFixed(2)}
                                            </Badge>
                                        </div>
                                    </Accordion.Header>
                                    <Accordion.Body className="p-1 p-sm-3 bg-white">
                                        {isEdit && (
                                            <div className="d-flex flex-row flex-nowrap justify-content-end gap-2 p-2 mb-2 bg-light rounded border" style={{ overflowX: 'auto' }}>
                                                {cuenta.estado?.id !== 3 ? (
                                                    <>
                                                        {canDeleteCuenta(cuenta) && (
                                                            <Button variant="outline-danger" size="sm" className="d-flex align-items-center justify-content-center gap-1 px-3 py-1 rounded text-nowrap"
                                                                onClick={() => handleDeleteCuenta(cuenta.id)}>
                                                                <span className="material-symbols-outlined fs-6">delete</span> {cuenta.isNew || cuenta.id < 0 ? 'Descartar' : 'Eliminar'}
                                                            </Button>
                                                        )}
                                                        <Button variant="primary" size="sm" className="d-flex align-items-center justify-content-center gap-1 px-3 py-1 rounded fw-bold text-nowrap"
                                                            onClick={() => handleOpenAddItem(cuenta.id)}>
                                                            <span className="material-symbols-outlined fs-6">add_circle</span> Añadir
                                                        </Button>
                                                        <Button variant="success" size="sm" className="d-flex align-items-center justify-content-center gap-1 px-3 py-1 rounded fw-bold text-white text-nowrap"
                                                            onClick={() => handleOpenPaymentModal(cuenta.id)}>
                                                            <span className="material-symbols-outlined fs-6">payments</span> Cobrar
                                                        </Button>
                                                    </>
                                                ) : (
                                                    <Badge bg="success" className="py-2 px-3 d-flex align-items-center gap-1 justify-content-center">
                                                        <span className="material-symbols-outlined fs-6">check_circle</span> Cuenta Pagada
                                                    </Badge>
                                                )}
                                            </div>
                                        )}

                                        {detalles.length === 0 ? (
                                            <div className="text-center py-4 rounded border border-dashed my-2">
                                                <span className="material-symbols-outlined text-muted" style={{ fontSize: '2rem', opacity: 0.5 }}>restaurant_menu</span>
                                                <p className="text-muted mt-2 mb-0">Sin productos en esta cuenta</p>
                                            </div>
                                        ) : (
                                            <div className="d-flex flex-column">
                                                {[
                                                    { titulo: 'Pedido Inicial', items: detalles.filter(d => getClasificacionDetalle(d) === 'Pedido Inicial') },
                                                    { titulo: 'Extras', items: detalles.filter(d => getClasificacionDetalle(d) === 'Extras') }
                                                ].map((grupo, gIdx) => grupo.items.length > 0 && (
                                                    <div key={gIdx} className="mb-2 border rounded overflow-hidden">
                                                        <div className="bg-light border-bottom px-2 py-1 fw-bold text-secondary d-flex align-items-center gap-1" style={{ fontSize: '0.9rem' }}>
                                                            <span className="material-symbols-outlined" style={{ fontSize: '1.1rem' }}>
                                                                {grupo.titulo === 'Extras' ? 'extension' : 'receipt'}
                                                            </span>
                                                            {grupo.titulo}
                                                        </div>
                                                        <div className="d-flex flex-column">
                                                            {grupo.items.map((det) => {
                                                                const isCompletado = det.cantidad_entregada === det.cantidad;
                                                                return isDeliver ? (
                                                                    <div
                                                                        key={det.id}
                                                                        className={`apple-line-item d-flex align-items-center justify-content-between py-2 px-2 border-bottom ${isCompletado ? 'bg-light' : 'bg-white'}`}
                                                                        style={{ gap: '8px' }}
                                                                    >
                                                                        <div className="d-flex align-items-center gap-2 flex-grow-1" style={{ minWidth: 0 }}>
                                                                            <button
                                                                                type="button"
                                                                                className="btn btn-link p-0 border-0 text-decoration-none d-flex align-items-center flex-shrink-0"
                                                                                onClick={() => handleEntregarItem(det.id, isCompletado ? 0 : det.cantidad)}
                                                                                title={isCompletado ? 'Marcar como pendiente' : 'Entregar todo'}
                                                                            >
                                                                                <span
                                                                                    className="material-symbols-outlined"
                                                                                    style={{
                                                                                        fontSize: '1.5rem',
                                                                                        color: isCompletado ? '#166534' : '#78716C',
                                                                                        fontVariationSettings: isCompletado ? "'FILL' 1" : "'FILL' 0",
                                                                                        cursor: 'pointer'
                                                                                    }}
                                                                                >
                                                                                    {isCompletado ? 'check_circle' : 'radio_button_unchecked'}
                                                                                </span>
                                                                            </button>
                                                                            <div className="d-flex flex-column" style={{ minWidth: 0 }}>
                                                                                <span
                                                                                    className={`fw-bold ${isCompletado ? 'text-decoration-line-through text-muted' : 'text-dark'}`}
                                                                                    style={{ fontSize: '0.95rem', wordBreak: 'normal', lineHeight: '1.25' }}
                                                                                >
                                                                                    {det.producto?.nombre}
                                                                                </span>
                                                                                {det.comentario && (
                                                                                    <span className="text-muted small mt-1 d-flex align-items-center gap-1">
                                                                                        <strong>Nota:</strong>
                                                                                        {det.comentario}
                                                                                    </span>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                        <div className="d-flex align-items-center flex-shrink-0">
                                                                            <Button
                                                                                variant="outline-secondary"
                                                                                size="sm"
                                                                                className="btn-qty px-2 rounded-start d-flex align-items-center justify-content-center" aria-label="Reducir cantidad entregada"
                                                                                disabled={det.cantidad_entregada <= 0}
                                                                                onClick={() => handleEntregarItem(det.id, det.cantidad_entregada - 1)}
                                                                            >
                                                                                -
                                                                            </Button>
                                                                            <div
                                                                                className="px-1 border-top border-bottom fw-bold bg-light d-flex align-items-center justify-content-center"
                                                                                style={{ height: '44px', minWidth: '45px' }}
                                                                            >
                                                                                <Form.Control
                                                                                    type="number"
                                                                                    className={`p-0 text-center fw-bold border-0 bg-transparent ${isCompletado ? 'text-success' : 'text-primary'}`}
                                                                                    style={{ width: '32px', boxShadow: 'none' }}
                                                                                    value={det.cantidad_entregada ?? 0}
                                                                                    onChange={(e) => {
                                                                                        let val = parseInt(e.target.value);
                                                                                        if (isNaN(val) || val < 0) val = 0;
                                                                                        if (val > det.cantidad) val = det.cantidad;
                                                                                        handleEntregarItem(det.id, val);
                                                                                    }}
                                                                                    onKeyDown={(e) => {
                                                                                        if (e.key === 'Enter') e.target.blur();
                                                                                    }}
                                                                                />
                                                                                <span className="text-muted small">/</span>
                                                                                <span className="text-muted small">{det.cantidad}</span>
                                                                            </div>
                                                                            <Button
                                                                                variant="outline-secondary"
                                                                                size="sm"
                                                                                className="btn-qty px-2 rounded-end d-flex align-items-center justify-content-center" aria-label="Aumentar cantidad entregada"
                                                                                disabled={det.cantidad_entregada >= det.cantidad}
                                                                                onClick={() => handleEntregarItem(det.id, det.cantidad_entregada + 1)}
                                                                            >
                                                                                +
                                                                            </Button>
                                                                        </div>
                                                                    </div>
                                                                ) : (
                                                                    <div
                                                                        key={det.id}
                                                                        className="apple-line-item d-flex align-items-center justify-content-between py-2 px-2 border-bottom bg-white"
                                                                        style={{ gap: '8px' }}
                                                                    >
                                                                        <div className="d-flex flex-column flex-grow-1" style={{ minWidth: 0 }}>
                                                                            <span className="fw-bold text-dark" style={{ fontSize: '0.95rem', wordBreak: 'normal', lineHeight: '1.25' }}>
                                                                                {det.producto?.nombre}
                                                                            </span>
                                                                            {det.comentario && (
                                                                                <span className="text-muted small mt-1 d-flex align-items-center gap-1">
                                                                                    <strong>Nota:</strong>
                                                                                    {det.comentario}
                                                                                </span>
                                                                            )}
                                                                        </div>

                                                                        <div className="d-flex align-items-center gap-2 flex-shrink-0 ms-auto">
                                                                            {(isEdit && cuenta.estado?.id !== 3) ? (
                                                                                <div className="d-flex align-items-center">
                                                                                    <Button variant="outline-secondary" size="sm" className="btn-qty px-2 rounded-start" aria-label="Reducir cantidad"
                                                                                        onClick={() => handleCambiarCantidadDetalle(det.id, det.cantidad - 1)}>
                                                                                        -
                                                                                    </Button>
                                                                                    <div className="px-1 border-top border-bottom fw-bold bg-light d-flex align-items-center justify-content-center"
                                                                                        style={{ height: '44px', minWidth: '38px' }}>
                                                                                        <Form.Control
                                                                                            type="number"
                                                                                            className="p-0 text-center fw-bold border-0 bg-transparent"
                                                                                            style={{ width: '34px', boxShadow: 'none' }}
                                                                                            defaultValue={det.cantidad}
                                                                                            key={`edit-${det.id}-${det.cantidad}`}
                                                                                            onBlur={(e) => {
                                                                                                let val = parseInt(e.target.value);
                                                                                                if (isNaN(val) || val < 0) val = 0;
                                                                                                e.target.value = val;
                                                                                                if (val !== det.cantidad) {
                                                                                                    handleCambiarCantidadDetalle(det.id, val);
                                                                                                }
                                                                                            }}
                                                                                            onKeyDown={(e) => {
                                                                                                if (e.key === 'Enter') e.target.blur();
                                                                                            }}
                                                                                        />
                                                                                    </div>
                                                                                    <Button variant="outline-secondary" size="sm" className="btn-qty px-2 rounded-end" aria-label="Aumentar cantidad"
                                                                                        onClick={() => handleCambiarCantidadDetalle(det.id, det.cantidad + 1)}>
                                                                                        +
                                                                                    </Button>
                                                                                </div>
                                                                            ) : (
                                                                                <div className="text-center fw-bold bg-light px-2 py-1 rounded border small">
                                                                                    <span className={`${det.cantidad_entregada === det.cantidad ? 'text-success' : 'text-primary'}`}>{det.cantidad_entregada}</span>
                                                                                    <span className="text-muted mx-1">/</span>
                                                                                    <span className="text-muted">{det.cantidad}</span>
                                                                                </div>
                                                                            )}

                                                                            <span className="fw-bold text-success text-end" style={{ minWidth: '70px', fontSize: '0.95rem' }}>
                                                                                Bs. {Number(det.subtotal).toFixed(2)}
                                                                            </span>

                                                                            {isEdit && cuenta.estado?.id !== 3 && (
                                                                                <Button variant="outline-danger" size="sm" className="p-1 d-flex align-items-center justify-content-center border-0"
                                                                                    aria-label="Eliminar ítem" onClick={() => handleDeleteDetalle(det.id)}>
                                                                                    <span className="material-symbols-outlined" style={{ fontSize: '1.2rem' }}>delete</span>
                                                                                </Button>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </Accordion.Body>
                                </Accordion.Item>
                            );
                        })}
                    </Accordion>
                ) : (
                    renderVistaTotales()
                )}

                {cuentas.length > 0 && (
                    <div className="total-pedido-container mt-4 p-3 p-md-4 rounded text-end shadow-sm d-flex justify-content-between align-items-center bg-white border">
                        <h4 className="mb-0 text-muted">Total del Pedido</h4>
                        <h2 className="mb-0 fw-bold text-primary display-6">Bs. {totalPedido.toFixed(2)}</h2>
                    </div>
                )}
            </div>

            {/* ========== MODAL AGREGAR CUENTA ========== */}
            <Modal show={showAddCuentaModal} onHide={() => { setShowAddCuentaModal(false); setAsignarNombre(false); setNombreCliente(''); }}>
                <Modal.Header closeButton className="border-0 pb-0">
                    <Modal.Title className="d-flex align-items-center gap-2">
                        <span className="material-symbols-outlined text-primary">person</span> Nueva Cuenta
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    {/* Toggle: asignar nombre */}
                    <div className="d-flex align-items-center gap-3 p-3 bg-light rounded mb-3">
                        <Form.Check
                            type="switch"
                            id="asignar-nombre-switch"
                            label={asignarNombre ? 'Con nombre asignado' : 'Sin nombre (automático)'}
                            checked={asignarNombre}
                            onChange={(e) => {
                                setAsignarNombre(e.target.checked);
                                if (!e.target.checked) setNombreCliente('');
                            }}
                        />
                    </div>

                    {asignarNombre && (
                        <Form.Group className="fade-in">
                            <Form.Label>Nombre del cliente</Form.Label>
                            <Form.Control
                                type="text"
                                value={nombreCliente}
                                onChange={(e) => setNombreCliente(e.target.value)}
                                placeholder="Ej: Juan, Mesa completa, etc."
                                className="bg-light"
                                autoFocus
                                onKeyDown={(e) => { if (e.key === 'Enter') handleAddCuenta(); }}
                            />
                        </Form.Group>
                    )}

                    {!asignarNombre && (
                        <p className="text-muted small mb-0">
                            <span className="material-symbols-outlined" style={{ fontSize: '1rem', verticalAlign: 'middle' }}>info</span>
                            {' '}Se creará automáticamente como <strong>"Cuenta {cuentas.length + 1}"</strong>. Podés asignarle un nombre activando el interruptor de arriba.
                        </p>
                    )}
                </Modal.Body>
                <Modal.Footer className="border-0 pt-0">
                    <Button variant="secondary" onClick={() => { setShowAddCuentaModal(false); setAsignarNombre(false); setNombreCliente(''); }}>Cancelar</Button>
                    <Button
                        variant="primary"
                        onClick={handleAddCuenta}
                        disabled={asignarNombre && !nombreCliente.trim()}
                        className="px-4"
                    >
                        Crear Cuenta
                    </Button>
                </Modal.Footer>
            </Modal>

            {/* ========== MODAL AGREGAR PRODUCTOS (CHECKLIST - VISTA DIVIDIDA / PESTAÑAS RESPONSIVAS) ========== */}
            <Modal show={showAddItemModal} onHide={() => setShowAddItemModal(false)} size="xl" fullscreen="lg-down" dialogClassName="modal-90w" contentClassName="pos-numbers">
                <Modal.Header closeButton className="border-bottom pb-3 px-3 px-md-4 bg-white">
                    <Modal.Title className="d-flex align-items-center gap-2 w-100 pe-2">
                        <span className="material-symbols-outlined text-primary fs-3">restaurant_menu</span>
                        <span className="fw-bold fs-5">Seleccionar Productos</span>
                        <div className="ms-auto d-none d-sm-flex align-items-center gap-2">
                            <span className="badge rounded-2 fs-6 fw-medium px-3 py-2 border" style={{ backgroundColor: '#FCFAF8', color: 'var(--cafe-secondary)', borderColor: '#E6DCD3' }}>
                                {listaSeleccionados.length} seleccionados
                            </span>
                            {listaSeleccionados.length > 0 && (
                                <span className="badge rounded-2 fs-6 fw-bold px-3 py-2 shadow-sm" style={{ backgroundColor: 'var(--cafe-primary)', color: '#ffffff' }}>
                                    Bs. {totalSeleccionados.toFixed(2)}
                                </span>
                            )}
                        </div>
                    </Modal.Title>
                </Modal.Header>

                {/* BARRA DE PESTAÑAS SOLO EN MÓVIL (d-lg-none) PARA ALTERNAR CATÁLOGO Y SELECCIONADOS SIN AMONTONAR */}
                <SegmentedControl value={mobileTab} onChange={setMobileTab} options={[{ value: 'menu', label: 'Menú' }, { value: 'seleccionados', label: `Seleccionados (${listaSeleccionados.length})` }]} label="Añadir productos" />

                <Modal.Body className="p-0 bg-light d-flex flex-column flex-lg-row modal-split-body">
                    {/* COLUMNA IZQUIERDA: CATÁLOGO DEL MENÚ (Visible en escritorio, en móvil solo si mobileTab === 'menu') */}
                    <div className={`d-flex flex-column flex-grow-1 bg-white border-end panel-catalogo-modal ${mobileTab === 'seleccionados' ? 'd-none' : 'd-flex'}`}>
                        {/* Fixed Header Area (Búsqueda y Categorías) */}
                        <div className="p-3 bg-white border-bottom flex-shrink-0">
                            <div className="mb-3">
                                <InputGroup>
                                    <InputGroup.Text className="bg-light border-end-0"><span className="material-symbols-outlined fs-5 text-muted">search</span></InputGroup.Text>
                                    <Form.Control
                                        type="text"
                                        className="bg-light border-start-0 shadow-none rounded-2"
                                        placeholder="Buscar por nombre, descripción o categoría..."
                                        value={busquedaProducto}
                                        onChange={(e) => setBusquedaProducto(e.target.value)}
                                        autoFocus
                                    />
                                    {busquedaProducto && (
                                        <Button variant="light" className="border rounded-2" onClick={() => setBusquedaProducto('')}>
                                            <span className="material-symbols-outlined fs-6 d-flex text-muted">close</span>
                                        </Button>
                                    )}
                                </InputGroup>
                            </div>
                            <div className="d-flex align-items-center gap-2 overflow-auto pb-1" style={{ whiteSpace: 'nowrap' }}>
                                <Button
                                    size="sm"
                                    variant={!filtroCategoria ? "primary" : "light"}
                                    className="rounded-2 px-3 py-1 fw-medium transition-colors border"
                                    style={!filtroCategoria ? {
                                        backgroundColor: 'var(--cafe-primary)',
                                        borderColor: 'var(--cafe-primary)',
                                        color: '#ffffff'
                                    } : {
                                        backgroundColor: '#ffffff',
                                        borderColor: '#E6DCD3',
                                        color: 'var(--text-main)'
                                    }}
                                    onClick={() => setFiltroCategoria('')}
                                >
                                    Todas las categorías
                                </Button>
                                {categorias.map((cat) => (
                                    <Button
                                        key={cat.id}
                                        size="sm"
                                        variant={parseInt(filtroCategoria) === cat.id ? "primary" : "light"}
                                        className="rounded-2 px-3 py-1 fw-medium transition-colors border"
                                        style={parseInt(filtroCategoria) === cat.id ? {
                                            backgroundColor: 'var(--cafe-primary)',
                                            borderColor: 'var(--cafe-primary)',
                                            color: '#ffffff'
                                        } : {
                                            backgroundColor: '#ffffff',
                                            borderColor: '#E6DCD3',
                                            color: 'var(--text-main)'
                                        }}
                                        onClick={() => setFiltroCategoria(parseInt(filtroCategoria) === cat.id ? '' : cat.id.toString())}
                                    >
                                        {cat.nombre}
                                    </Button>
                                ))}
                            </div>
                        </div>

                        {/* Scrollable Content Area del Catálogo */}
                        <div className="productos-lista checklist-container p-3 overflow-auto flex-grow-1 bg-light bg-opacity-50" style={{ minHeight: 0 }}>
                            {productosFiltrados.length === 0 ? (
                                <div className="text-center py-5 my-5">
                                    <span className="material-symbols-outlined text-muted" style={{ fontSize: '3.5rem', opacity: 0.5 }}>search_off</span>
                                    <h6 className="text-muted mt-3 fw-semibold">No se encontraron productos</h6>
                                </div>
                            ) : (
                                <Row className="g-2 g-md-3">
                                    {productosFiltrados.map((p) => {
                                        const seleccionado = productosSeleccionados[p.id];
                                        const isAgotado = !p.disponible;

                                        return (
                                            <Col xs={12} sm={6} key={p.id}>
                                                <div className={`p-3 border rounded d-flex flex-column h-100 transition-colors ${seleccionado ? 'border-primary bg-primary bg-opacity-10 shadow-sm' : 'bg-white shadow-sm'} ${isAgotado ? 'opacity-50 grayscale' : ''}`}>
                                                    <div className="apple-catalog-product cursor-pointer" role="button" tabIndex={0} aria-label={`Seleccionar ${p.nombre}`} aria-pressed={!!seleccionado} onKeyDown={event => { if (['Enter', ' '].includes(event.key)) { event.preventDefault(); if (!isAgotado) toggleProductoChecklist(p.id); } }}
                                                         onClick={() => !isAgotado && toggleProductoChecklist(p.id)}
                                                    >

                                                        <ProductPhoto src={p.imagePaths?.[0]} name={p.nombre} className="me-3" />

                                                        <div className="flex-grow-1" style={{ minWidth: 0 }}>
                                                            <h6 className="mb-0 fw-semibold text-truncate" style={{ fontSize: '1rem' }}>{p.nombre}</h6>
                                                            <small className="text-muted text-truncate d-block" style={{ fontSize: '0.85rem' }}>{p.categoria?.nombre}</small>
                                                            {isAgotado && <Badge bg="secondary" className="mt-1 fw-normal" style={{ fontSize: '0.7rem' }}>Agotado</Badge>}
                                                        </div>

                                                        <div className="fw-bold text-dark text-end ms-2 text-nowrap flex-shrink-0 fs-6">
                                                            Bs. {parseFloat(p.precio).toFixed(2)}
                                                        </div>
                                                    </div>

                                                    {/* Controles de cantidad y comentario dentro del catálogo */}
                                                    {(
                                                        <div className="mt-auto pt-2 border-top mt-2 fade-in">
                                                            <Row className="g-2 align-items-center">
                                                                <Col xs={12} sm="auto">
                                                                    <div className="d-flex align-items-center border bg-light rounded shadow-sm">
                                                                        <Button variant="light" className="btn-qty border-0 px-2 rounded-start fw-bold fs-6" aria-label="Reducir cantidad" disabled={!seleccionado} onClick={() => updateChecklistCount(p.id, -1)}>-</Button>
                                                                        <Form.Control
                                                                            type="number"
                                                                            className="border-0 text-center fw-bold p-1 hide-arrows rounded-0 bg-light pos-checklist-quantity"
                                                                            style={{ fontSize: '0.95rem' }}
                                                                            value={seleccionado?.cantidad || 0} disabled={isAgotado}
                                                                            onChange={(e) => { if (!seleccionado) toggleProductoChecklist(p.id); setChecklistCount(p.id, e.target.value); }}
                                                                            onBlur={(e) => {
                                                                                if (e.target.value === '' || parseInt(e.target.value) < 1) {
                                                                                    setChecklistCount(p.id, '1');
                                                                                }
                                                                            }}
                                                                        />
                                                                        <Button variant="light" className="btn-qty border-0 px-2 rounded-end fw-bold fs-6" aria-label="Aumentar cantidad" disabled={isAgotado} onClick={() => seleccionado ? updateChecklistCount(p.id, 1) : toggleProductoChecklist(p.id)}>+</Button>
                                                                    </div>
                                                                </Col>
                                                                <Col xs={12} sm>
                                                                    <Form.Control
                                                                        type="text"
                                                                        size="sm"
                                                                        className="py-2 px-3 shadow-sm border-secondary border-opacity-25"
                                                                        placeholder="+ Nota: sin hielo, poco azúcar..."
                                                                        value={seleccionado?.comentario || ''} disabled={!seleccionado}
                                                                        onChange={(e) => updateChecklistComment(p.id, e.target.value)}
                                                                    />
                                                                </Col>
                                                            </Row>
                                                        </div>
                                                    )}
                                                </div>
                                            </Col>
                                        );
                                    })}
                                </Row>
                            )}
                        </div>
                    </div>

                    {/* COLUMNA DERECHA: SECCIÓN DE PRODUCTOS SELECCIONADOS CON NOTAS (Visible en escritorio siempre, en móvil solo si mobileTab === 'seleccionados') */}
                    <div className={`d-flex flex-column bg-white border-start shadow-sm panel-seleccionados-modal ${mobileTab === 'menu' ? 'd-none' : 'd-flex flex-grow-1'}`}>
                        {/* Header de la sección */}
                        <div className="p-3 bg-light border-bottom d-flex justify-content-between align-items-center flex-shrink-0">
                            <h6 className="mb-0 fw-bold text-dark d-flex align-items-center gap-2">
                                <span className="material-symbols-outlined text-primary fs-5">shopping_cart</span>
                                Seleccionados ({listaSeleccionados.length})
                            </h6>
                            {listaSeleccionados.length > 0 && (
                                <Button variant="link" size="sm" className="text-danger text-decoration-none p-0 fw-semibold" onClick={clearChecklist}>
                                    Limpiar todo
                                </Button>
                            )}
                        </div>

                        {/* Lista detallada de ítems seleccionados con cantidad y NOTA */}
                        <div className="p-3 overflow-auto flex-grow-1 d-flex flex-column gap-3 bg-light bg-opacity-50" style={{ minHeight: 0 }}>
                            {listaSeleccionados.length === 0 ? (
                                <div className="text-center py-5 my-auto">
                                    <span className="material-symbols-outlined text-muted" style={{ fontSize: '4rem', opacity: 0.35 }}>shopping_cart_off</span>
                                    <h6 className="text-muted mt-3 fw-semibold">Sin productos seleccionados</h6>
                                    <p className="text-muted small mb-0 px-3">Selecciona productos del menú para agregar notas o detalles.</p>
                                </div>
                            ) : (
                                listaSeleccionados.map((item) => {
                                    const p = item.producto;
                                    const seleccionado = productosSeleccionados[p.id];
                                    const isAgotado = !p.disponible;
                                    return (
                                        <div key={p.id} className="bg-white border rounded p-3 shadow-sm d-flex flex-column gap-3 fade-in">
                                            <div className="d-flex align-items-center justify-content-between">
                                                <div className="d-flex align-items-center flex-grow-1" style={{ minWidth: 0 }}>
                                                    <ProductPhoto src={p.imagePaths?.[0]} name={p.nombre} className="me-3" />
                                                    <div className="flex-grow-1" style={{ minWidth: 0 }}>
                                                        <h6 className="mb-0 fw-bold text-dark text-truncate" style={{ fontSize: '0.98rem' }}>{p.nombre}</h6>
                                                        <small className="text-muted d-block" style={{ fontSize: '0.82rem' }}>Bs. {parseFloat(p.precio).toFixed(2)} c/u</small>
                                                    </div>
                                                </div>
                                                <div className="text-end ms-2 flex-shrink-0 d-flex flex-column align-items-end">
                                                    <div className="fw-bold text-dark fs-6">Bs. {(item.cantidad * parseFloat(p.precio)).toFixed(2)}</div>
                                                    <button type="button" className="btn btn-link text-danger p-0 border-0 small text-decoration-none d-flex align-items-center mt-1" onClick={() => toggleProductoChecklist(p.id)} title="Eliminar ítem">
                                                        <span className="material-symbols-outlined" style={{ fontSize: '1.3rem' }}>delete</span>
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Controles de cantidad y comentario detallados (Estilo imagen de referencia) */}
                                            <div className="pt-2 border-top">
                                                <Row className="g-2 align-items-center">
                                                    <Col xs={12} sm="auto">
                                                        <div className="d-flex align-items-center border bg-light rounded shadow-sm">
                                                            <Button variant="light" className="btn-qty border-0 px-2 rounded-start fw-bold fs-6" aria-label="Reducir cantidad" disabled={!seleccionado} onClick={() => updateChecklistCount(p.id, -1)}>-</Button>
                                                            <Form.Control
                                                                type="number"
                                                                className="border-0 text-center fw-bold p-1 hide-arrows rounded-0 bg-light pos-checklist-quantity"
                                                                style={{ fontSize: '0.95rem' }}
                                                                value={item.cantidad}
                                                                onChange={(e) => { if (!seleccionado) toggleProductoChecklist(p.id); setChecklistCount(p.id, e.target.value); }}
                                                                onBlur={(e) => {
                                                                    if (e.target.value === '' || parseInt(e.target.value) < 1) {
                                                                        setChecklistCount(p.id, '1');
                                                                    }
                                                                }}
                                                            />
                                                            <Button variant="light" className="btn-qty border-0 px-2 rounded-end fw-bold fs-6" aria-label="Aumentar cantidad" disabled={isAgotado} onClick={() => seleccionado ? updateChecklistCount(p.id, 1) : toggleProductoChecklist(p.id)}>+</Button>
                                                        </div>
                                                    </Col>
                                                    <Col xs={12} sm>
                                                        <Form.Control
                                                            type="text"
                                                            size="sm"
                                                            className="py-2 px-3 shadow-sm border-secondary border-opacity-25"
                                                            placeholder="+ Nota: sin hielo, poco azúcar..."
                                                            value={item.comentario}
                                                            onChange={(e) => updateChecklistComment(p.id, e.target.value)}
                                                            style={{ fontSize: '0.88rem' }}
                                                        />
                                                    </Col>
                                                </Row>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </Modal.Body>
                <Modal.Footer className="border-top bg-white px-4 py-3 d-flex justify-content-between align-items-center">
                    <div className="d-flex align-items-center gap-2">
                        <span className="text-muted fw-semibold">Total a agregar:</span>
                        <span className="fw-bold fs-4" style={{ color: 'var(--cafe-primary)' }}>Bs. {totalSeleccionados.toFixed(2)}</span>
                    </div>
                    <div className="d-flex gap-2">
                        <Button variant="outline-secondary" onClick={() => setShowAddItemModal(false)} className="px-4 py-2 fw-semibold rounded-2">Cancelar</Button>
                        <Button
                            variant="primary"
                            onClick={handleAddMultipleItems}
                            disabled={listaSeleccionados.length === 0}
                            className="px-4 py-2 fw-bold rounded-2 d-flex align-items-center justify-content-center gap-2 shadow-sm border-0"
                            style={{ backgroundColor: 'var(--cafe-primary)', color: '#ffffff' }}
                        >
                            <span className="material-symbols-outlined fs-5">check</span>
                            Añadir ({listaSeleccionados.length}) · Bs. {totalSeleccionados.toFixed(2)}
                        </Button>
                    </div>
                </Modal.Footer>
            </Modal>

            {/* MODAL PAGO DE CUENTA */}
            <Modal show={showPaymentModal} onHide={handleClosePaymentModal} backdrop="static" size="md" contentClassName="pos-numbers">
                <Modal.Header closeButton className="bg-success text-white border-bottom-0 pb-4">
                    <Modal.Title className="d-flex align-items-center gap-2 m-0 fs-4 fw-bold">
                        <span className="material-symbols-outlined">point_of_sale</span>
                        {paymentData?.cuentaId === 'ALL' ? 'Procesar Pago Completo' : 'Procesar Pago'}
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body className="px-4 py-4 pt-1 position-relative">
                    <div className="bg-white rounded-circle position-absolute start-50 translate-middle-x shadow-sm d-flex align-items-center justify-content-center" style={{ top: '-30px', width: '60px', height: '60px' }}>
                        <span className="material-symbols-outlined text-success" style={{ fontSize: '2rem' }}>receipt_long</span>
                    </div>

                    <div className="text-center mt-4 mb-4">
                        <h6 className="text-muted text-uppercase mb-1" style={{ letterSpacing: '1px', fontSize: '0.8rem' }}>Total a Pagar</h6>
                        <h1 className="display-4 fw-bold text-dark m-0">Bs. {paymentData.totalCuenta?.toFixed(2)}</h1>
                    </div>

                    <Form>
                        <Form.Group className="mb-4">
                            <Form.Label className="fw-bold text-secondary">Método de Pago</Form.Label>
                            <SegmentedControl value={paymentData.tipo_pago} onChange={value => handlePaymentDataChange('tipo_pago', value)} options={['Efectivo', 'QR', 'Mixto']} label="Método de Pago" />
                        </Form.Group>

                        {/* CONTROLES PARA EFECTIVO */}
                        {paymentData.tipo_pago === 'Efectivo' && (
                            <div className="payment-details fade-in">
                                <Form.Group className="mb-3">
                                    <Form.Label className="fw-bold text-secondary">Monto Recibido</Form.Label>
                                    <InputGroup size="lg">
                                        <InputGroup.Text className="bg-light fw-bold text-muted">Bs.</InputGroup.Text>
                                        <Form.Control
                                            type="number"
                                            placeholder="0.00"
                                            className="fw-bold"
                                            value={paymentData.monto_pagado}
                                            onChange={(e) => handlePaymentDataChange('monto_pagado', e.target.value)}
                                            autoFocus
                                        />
                                    </InputGroup>
                                </Form.Group>

                                <div className="d-flex justify-content-between align-items-center p-3 rounded bg-light border">
                                    <span className="fw-bold text-muted">Cambio a devolver:</span>
                                    <span className={`fs-4 fw-bold ${paymentData.monto_cambio > 0 ? 'text-primary' : 'text-muted'}`}>
                                        Bs. {paymentData.monto_cambio?.toFixed(2)}
                                    </span>
                                </div>
                            </div>
                        )}

                        {/* CONTROLES PARA QR */}
                        {paymentData.tipo_pago === 'QR' && (
                            <div className="payment-details fade-in d-flex flex-column align-items-center">
                                <div className="qr-box p-2 border rounded bg-white shadow-sm mb-3">
                                    <img
                                        src={paymentData.qrUrl}
                                        alt="Código QR del Local"
                                        style={{ width: '200px', height: '200px', objectFit: 'contain' }}
                                        onError={(e) => { e.target.style.display = 'none'; }}
                                    />
                                </div>
                                <p className="text-center text-muted mb-3">Muestra este código al cliente para que realice la transferencia de <strong>Bs. {paymentData.totalCuenta?.toFixed(2)}</strong>.</p>

                                <div className="w-100 mt-2">
                                    <Form.Label className="fw-bold text-secondary">Comprobantes (Opcional)</Form.Label>
                                    <div className="input-group">
                                        <input
                                            type="file"
                                            className="form-control"
                                            id="comprobantes-upload"
                                            multiple
                                            accept="image/*"
                                            onChange={(e) => {
                                                const files = Array.from(e.target.files).map(f => f.name);
                                                handlePaymentDataChange('comprobantes', files);
                                            }}
                                        />
                                    </div>
                                    <small className="text-muted mt-1 d-block">Sube capturas de pantalla de la transferencia.</small>
                                </div>
                            </div>
                        )}

                        {/* CONTROLES PARA MIXTO */}
                        {paymentData.tipo_pago === 'Mixto' && (
                            <div className="payment-details fade-in">
                                <img className="apple-payment-qr" src={paymentData.qrUrl} alt="Código QR del local" />
                                <div className="alert alert-info py-2 px-3 mb-3 d-flex align-items-center gap-2">
                                    <span className="material-symbols-outlined">info</span>
                                    <small>El cliente pagará <strong>parte en efectivo</strong> y <strong>parte por QR</strong>. Ingresa cada monto por separado.</small>
                                </div>
                                <Form.Group className="mb-3">
                                    <Form.Label className="fw-bold text-secondary">Monto Transferido por QR</Form.Label>
                                    <InputGroup size="lg">
                                        <InputGroup.Text className="bg-light fw-bold text-muted">Bs.</InputGroup.Text>
                                        <Form.Control
                                            type="number"
                                            placeholder="0.00"
                                            className="fw-bold"
                                            value={paymentData.monto_qr_transferido}
                                            onChange={(e) => handlePaymentDataChange('monto_qr_transferido', e.target.value)}
                                            autoFocus
                                        />
                                    </InputGroup>
                                </Form.Group>
                                <Form.Group className="mb-3">
                                    <Form.Label className="fw-bold text-secondary">Monto Recibido en Efectivo</Form.Label>
                                    <InputGroup size="lg">
                                        <InputGroup.Text className="bg-light fw-bold text-muted">Bs.</InputGroup.Text>
                                        <Form.Control
                                            type="number"
                                            placeholder="0.00"
                                            className="fw-bold"
                                            value={paymentData.monto_efectivo_recibido}
                                            onChange={(e) => handlePaymentDataChange('monto_efectivo_recibido', e.target.value)}
                                        />
                                    </InputGroup>
                                </Form.Group>
                                <div className="d-flex justify-content-between align-items-center p-3 rounded bg-light border">
                                    <span className="fw-bold text-muted">Cambio a devolver:</span>
                                    <span className={`fs-4 fw-bold ${paymentData.monto_cambio > 0 ? 'text-primary' : 'text-muted'}`}>
                                        Bs. {Number(paymentData.monto_cambio || 0).toFixed(2)}
                                    </span>
                                </div>
                            </div>
                        )}
                    </Form>
                </Modal.Body>
                <Modal.Footer className="border-top-0 pt-0 px-4 pb-4 border-top">
                    <Button variant="light" onClick={handleClosePaymentModal} className="px-4 border">Cancelar</Button>
                    <Button
                        variant="success"
                        onClick={handleProcessPayment}
                        disabled={saving}
                        className="px-4 d-flex align-items-center gap-2 fw-bold text-white fs-6 py-2 w-100 mt-3"
                    >
                        {saving ? <Spinner size="sm" animation="border" /> : <span className="material-symbols-outlined">check_circle</span>}
                        Confirmar Cobro
                    </Button>
                </Modal.Footer>
            </Modal>

            {/* MODAL COMPARTIR WHATSAPP */}
            <Modal show={showWhatsappModal} onHide={handleCloseWhatsappModal}>
                <Modal.Header closeButton className="bg-info text-white border-bottom-0 pb-4">
                    <Modal.Title className="d-flex align-items-center gap-2 m-0 fs-4 fw-bold">
                        <span className="material-symbols-outlined">share</span>
                        Compartir Detalle por WhatsApp
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body className="px-4 py-4 pt-4 position-relative">
                    <div className="text-center mb-4">
                        <span className="material-symbols-outlined text-info" style={{ fontSize: '4rem' }}>forum</span>
                        <p className="text-muted mt-3">Ingresa el número de teléfono del cliente con el código de país (ej. +591 xxxxxxxx) para enviarle el PDF del pedido.</p>
                    </div>

                    <Form>
                        <Form.Group className="mb-4">
                            <Form.Label className="fw-bold text-secondary">Número de WhatsApp</Form.Label>
                            <InputGroup size="lg">
                                <InputGroup.Text className="bg-light fw-bold text-muted"><span className="material-symbols-outlined fs-5">call</span></InputGroup.Text>
                                <Form.Control
                                    type="tel"
                                    placeholder="+591 61234567"
                                    className="fw-bold"
                                    value={whatsappPhone}
                                    onChange={(e) => setWhatsappPhone(e.target.value)}
                                    autoFocus
                                />
                            </InputGroup>
                        </Form.Group>
                    </Form>
                </Modal.Body>
                <Modal.Footer className="border-top-0 pt-0 px-4 pb-4 border-top">
                    <Button variant="light" onClick={handleCloseWhatsappModal} className="px-4 border">Cancelar</Button>
                    <Button
                        variant="info"
                        onClick={handleShareWhatsapp}
                        disabled={saving || !whatsappPhone}
                        className="px-4 d-flex align-items-center gap-2 fw-bold text-white fs-6 py-2"
                    >
                        {saving ? <Spinner size="sm" animation="border" /> : <span className="material-symbols-outlined">send</span>}
                        Enviar Mensaje
                    </Button>
                </Modal.Footer>
            </Modal>
            <Modal show={showJustificativoModal} onHide={() => !saving && setShowJustificativoModal(false)}>
                <Modal.Header closeButton={!saving}>
                    <Modal.Title className="d-flex align-items-center gap-2 text-danger">
                        <span className="material-symbols-outlined fs-3">warning</span>
                        Justificar Eliminación
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <p className="text-muted">Por favor, ingresa el motivo por el cual estás eliminando este pedido. Esta acción quedará registrada para auditoría.</p>
                    <Form.Group>
                        <Form.Label>Motivo de la eliminación (obligatorio):</Form.Label>
                        <Form.Control
                            as="textarea" required
                            rows={3}
                            placeholder="Ej. El cliente se retiró antes de ser atendido..."
                            value={justificativoText}
                            onChange={(e) => setJustificativoText(e.target.value)}
                            disabled={saving}
                            autoFocus
                        />
                        {justificativoText.trim().length > 0 && justificativoText.trim().length < 5 && (
                            <Form.Text className="text-danger">El justificativo debe tener al menos 5 caracteres.</Form.Text>
                        )}
                    </Form.Group>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowJustificativoModal(false)} disabled={saving}>
                        Cancelar
                    </Button>
                    <Button variant="danger" onClick={confirmCancelarPedido} disabled={saving || justificativoText.trim().length < 5}>
                        {saving ? <><Spinner size="sm" className="me-2" />Eliminando...</> : 'Confirmar Eliminación'}
                    </Button>
                </Modal.Footer>
            </Modal>

        </Container>
    );
};

export default PedidoView;
