import { createElement, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Plus, LayoutGrid, Clock, UserRound, Eye, Pencil, CheckCheck, ShoppingBag } from 'lucide-react';
import { useMeseroMesas } from './useMeseroMesas';
import NotificationToast from '../../../components/NotificationToast';
import BottomSheet from '../../../components/ui/BottomSheet';
import CafeSelect from '../../../components/ui/CafeSelect';
import Switch from '../../../components/ui/Switch';
import SegmentedControl from '../../../components/ui/SegmentedControl';
import { PosOrdersSkeleton } from '../../../components/ui/Skeleton';

const MeseroMesas = () => {
    const {
        toast, hideToast, mesas, pedidosActivos, pedidosActivosFiltrados, loading, error,
        showCrearPedidoModal, setShowCrearPedidoModal, mesaSeleccionada, setMesaSeleccionada, mesasDisponibles,
        filtroMisPedidos, setFiltroMisPedidos, filtroBusqueda, setFiltroBusqueda,
        filtroEntrega, setFiltroEntrega, pendientesEntregaCount,
        handleCrearPedido, handleAbrirPedido, isSubmitting
    } = useMeseroMesas();
    const [searchParams, setSearchParams] = useSearchParams();
    const requestedNew = useRef(false);
    useEffect(() => {
        if (loading || error || searchParams.get('nuevo') !== '1' || requestedNew.current) return;
        requestedNew.current = true;
        setSearchParams({}, { replace: true });
        handleCrearPedido();
    }, [loading, error, searchParams, setSearchParams, handleCrearPedido]);
    useEffect(() => { if (searchParams.get('nuevo') !== '1') requestedNew.current = false; }, [searchParams]);

    return <main className="apple-ui apple-page">
        <NotificationToast {...toast} onClose={hideToast} />
        <div className="apple-screen-heading"><div><p className="apple-eyebrow">TU TURNO, EN ORDEN</p><h1>Mesas y Pedidos</h1></div>
            <button className="apple-button" disabled={isSubmitting || loading} onClick={handleCrearPedido}><Plus size={18} />{isSubmitting ? 'Abriendo…' : 'Nuevo Pedido'}</button></div>
        {error ? <p className="apple-alert danger" role="alert">{error}</p> : loading ? <PosOrdersSkeleton /> : <>
            <div className="apple-order-filters"><label className="apple-search"><Search size={20} /><input type="search" aria-label="Buscar mesa, cliente o pedido" placeholder="Mesa, Cliente, Pedido..." value={filtroBusqueda} onChange={e => setFiltroBusqueda(e.target.value)} /></label>
                <Switch id="mis-pedidos-switch" checked={filtroMisPedidos} onChange={setFiltroMisPedidos} label="Solo Mis Pedidos" />
                <SegmentedControl value={filtroEntrega} onChange={setFiltroEntrega} label="Entregas de los pedidos" options={[
                    { value: 'todos', label: 'Todos' },
                    { value: 'pendientes', label: <>Por entregar {pendientesEntregaCount > 0 && <span className="apple-badge tone-warning apple-delivery-count">{pendientesEntregaCount}</span>}</> },
                ]} /></div>
            <div className="apple-section-heading"><h2>Pedidos activos</h2><span className="apple-badge">{pedidosActivosFiltrados.length}</span></div>
            {!pedidosActivosFiltrados.length ? <p className="apple-empty apple-card">{filtroEntrega === 'pendientes' ? '¡Todo entregado! No hay pedidos con entregas pendientes.' : 'No hay pedidos activos disponibles.'}</p> : <div className="apple-orders-grid">{pedidosActivosFiltrados.map(pedido => <article className="apple-card apple-order-card" key={pedido.id}>
                <div className="apple-order-top"><div className="apple-order-identifiers"><h3 className="apple-badge">#{pedido.id}</h3><span className="apple-badge">{pedido.mesa?.numero == null ? 'Sin Mesa' : pedido.mesa.numero === 0 || pedido.mesa.descripcion?.toUpperCase() === 'PARA LLEVAR' ? 'Para Llevar' : pedido.mesa.es_juntada ? 'Mesa Juntada' : `Mesa ${pedido.mesa.numero}`}</span></div><strong className="apple-price">Bs. {(pedido.cuentas || []).reduce((sum, c) => sum + Number(c.total || 0), 0).toFixed(2)}</strong></div>
                <div className="apple-order-metadata"><span><UserRound size={14} aria-hidden="true" />{pedido.usuario?.persona?.nombre} {pedido.usuario?.persona?.apellido}</span><span>{pedido.cuentas?.map(c => c.nombre_cliente).filter(Boolean).join(' · ') || 'Sin Cliente'}</span><span><Clock size={14} aria-hidden="true" />{new Date(pedido.fecha_apertura).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></div>
                {Number(pedido.items_pendientes_entrega) > 0 ? <span className="apple-badge tone-warning apple-delivery-status">{pedido.items_pendientes_entrega} por entregar</span> : Number(pedido.total_items) > 0 && Number(pedido.items_pendientes_entrega) === 0 ? <span className="apple-badge tone-success apple-delivery-status">Entregado</span> : null}
                <div className="apple-mode-actions">{[{ mode: 'view', label: 'Ver', icon: Eye }, { mode: 'edit', label: 'Editar', icon: Pencil }, { mode: 'deliver', label: 'Entregar', icon: CheckCheck }].map(({ mode, label, icon }) => <button key={mode} className={`apple-button apple-order-action-${mode} ${mode === 'deliver' && Number(pedido.items_pendientes_entrega) > 0 ? 'tone-warning' : mode === 'edit' ? '' : 'secondary'}`} onClick={() => handleAbrirPedido(pedido, mode)}>{createElement(icon, { size: 16, 'aria-hidden': true })}{label}</button>)}</div>
            </article>)}</div>}
            <div className="apple-section-heading"><h2>Estado de Mesas</h2><LayoutGrid size={20} /></div>
            <div className="apple-tables-grid">{mesas.map(mesa => {
                const orders = pedidosActivos.filter(p => p.mesa?.id === mesa.id);
                const takeaway = mesa.numero === 0 || mesa.descripcion?.toUpperCase() === 'PARA LLEVAR';
                const status = mesa.estado?.nombre || 'DISPONIBLE';
                return <button key={mesa.id} className={`apple-table-tile status-${status.toLowerCase()}${takeaway ? ' is-takeaway' : ''}`} onClick={() => {
                    if (orders.length === 1 || (!mesa.es_juntada && orders.length)) handleAbrirPedido(orders[0]);
                    else if (orders.length > 1) setFiltroBusqueda(takeaway ? 'llevar' : String(mesa.numero));
                }} aria-label={`${takeaway ? 'Para Llevar' : `Mesa ${mesa.numero}`}, ${status}`}>
                    <span className="apple-table-icon" aria-hidden="true">{takeaway ? <ShoppingBag size={23} /> : <LayoutGrid size={23} />}</span><strong>{takeaway ? 'Para Llevar' : mesa.es_juntada ? 'Mesa Juntada' : `Mesa ${mesa.numero}`}</strong>
                    <span className="apple-table-status"><i aria-hidden="true" />{takeaway ? 'Retiros' : { DISPONIBLE: 'Disponible', OCUPADA: 'Ocupada', RESERVADA: 'Reservada' }[status] || status}</span>
                    {orders.length > 0 && <small>#{orders[0].id}{orders.length > 1 ? ` · ${orders.length} pedidos` : ' · 1 pedido'}</small>}
                </button>;
            })}</div>
        </>}
        <BottomSheet open={showCrearPedidoModal} onOpenChange={setShowCrearPedidoModal} title="Crear Nuevo Pedido" footer={<><button className="apple-button secondary" onClick={() => setShowCrearPedidoModal(false)}>Cancelar</button><button className="apple-button" disabled={isSubmitting} onClick={handleCrearPedido}>Crear Pedido</button></>}>
            <CafeSelect
                label="Asignar Mesa"
                placeholder="Sin mesa asignada"
                value={mesaSeleccionada}
                onChange={val => setMesaSeleccionada(val)}
                options={[
                    { value: '', label: 'Sin mesa asignada' },
                    ...mesasDisponibles.map(mesa => ({
                        value: mesa.id,
                        label: mesa.numero === 0 ? 'Para Llevar' : mesa.es_juntada ? 'Mesa Juntada' : `Mesa ${mesa.numero}`,
                    })),
                ]}
            />
        </BottomSheet>
    </main>;
};
export default MeseroMesas;
