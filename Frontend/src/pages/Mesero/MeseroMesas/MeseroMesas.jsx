import { createElement, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Plus, LayoutGrid, Clock, UserRound, Eye, Pencil, CheckCheck, ShoppingBag } from 'lucide-react';
import { useMeseroMesas } from './useMeseroMesas';
import NotificationToast from '../../../components/NotificationToast';
import BottomSheet from '../../../components/ui/BottomSheet';
import CafeSelect from '../../../components/ui/CafeSelect';
import Switch from '../../../components/ui/Switch';
import SegmentedControl from '../../../components/ui/SegmentedControl';
import { PosOrdersSkeleton } from '../../../components/ui/Skeleton';

const orderTotal = pedido => (pedido.cuentas || []).reduce((sum, cuenta) => sum + Number(cuenta.total || 0), 0);
const waiterName = pedido => pedido.usuario?.persona?.nombre?.trim().split(/\s+/)[0] || pedido.usuario?.username || 'Sin asignar';
const tableLabel = mesa => mesa?.numero == null ? 'Sin Mesa' : mesa.numero === 0 || mesa.descripcion?.toUpperCase() === 'PARA LLEVAR' ? 'Para Llevar' : mesa.es_juntada ? 'Mesa Juntada' : `Mesa ${mesa.numero}`;
const elapsedTime = (date, now) => {
    const opened = new Date(date).getTime();
    if (!Number.isFinite(opened)) return 'Recién abierto';
    const minutes = Math.max(0, Math.floor((now - opened) / 60000));
    return minutes < 60 ? `hace ${minutes} min` : `hace ${Math.floor(minutes / 60)} h ${minutes % 60} min`;
};
const DeliveryBadge = ({ pedido }) => Number(pedido.items_pendientes_entrega) > 0
    ? <span className="apple-badge tone-warning">{pedido.items_pendientes_entrega} por entregar</span>
    : Number(pedido.total_items) > 0 ? <span className="apple-badge tone-success">Entregado</span> : null;

const MeseroMesas = () => {
    const {
        toast, hideToast, mesas, pedidosActivos, pedidosActivosFiltrados, loading, error,
        showCrearPedidoModal, setShowCrearPedidoModal, mesaSeleccionada, setMesaSeleccionada, mesasDisponibles,
        filtroMisPedidos, setFiltroMisPedidos, filtroBusqueda, setFiltroBusqueda,
        filtroEntrega, setFiltroEntrega, pendientesEntregaCount,
        handleCrearPedido, handleAbrirPedido, isSubmitting
    } = useMeseroMesas();
    const [searchParams, setSearchParams] = useSearchParams();
    const [selectedId, setSelectedId] = useState(null);
    const [desktop, setDesktop] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
    const [now, setNow] = useState(() => Date.now());
    const selected = pedidosActivosFiltrados.find(pedido => pedido.id === selectedId) || pedidosActivosFiltrados[0];
    useEffect(() => {
        const interval = setInterval(() => setNow(Date.now()), 60000);
        const media = window.matchMedia('(min-width: 1024px)');
        const updateDesktop = event => setDesktop(event.matches);
        media.addEventListener('change', updateDesktop);
        return () => { clearInterval(interval); media.removeEventListener('change', updateDesktop); };
    }, []);
    const requestedNew = useRef(false);
    useEffect(() => {
        if (loading || error || searchParams.get('nuevo') !== '1' || requestedNew.current) return;
        requestedNew.current = true;
        setSearchParams({}, { replace: true });
        handleCrearPedido();
    }, [loading, error, searchParams, setSearchParams, handleCrearPedido]);
    useEffect(() => { if (searchParams.get('nuevo') !== '1') requestedNew.current = false; }, [searchParams]);

    return <main className="apple-ui apple-page apple-mesero-workspace">
        <NotificationToast {...toast} onClose={hideToast} />
        <div className="apple-screen-heading"><div><p className="apple-eyebrow">TU TURNO, EN ORDEN</p><h1>Mesas y Pedidos</h1></div>
            <button className="apple-button" disabled={isSubmitting || loading} onClick={handleCrearPedido}><Plus size={18} />{isSubmitting ? 'Abriendo…' : 'Nuevo Pedido'}</button></div>
        {error ? <p className="apple-alert danger" role="alert">{error}</p> : loading ? <PosOrdersSkeleton /> : <>
            <div className="apple-workspace-columns"><div className="apple-workspace-list">
            <div className="apple-order-filters"><label className="apple-search"><Search size={20} /><input type="search" aria-label="Buscar mesa, cliente o pedido" placeholder="Mesa, Cliente, Pedido..." value={filtroBusqueda} onChange={e => setFiltroBusqueda(e.target.value)} /></label>
                <Switch id="mis-pedidos-switch" checked={filtroMisPedidos} onChange={setFiltroMisPedidos} label="Solo Mis Pedidos" />
                <SegmentedControl value={filtroEntrega} onChange={setFiltroEntrega} label="Entregas de los pedidos" options={[
                    { value: 'todos', label: 'Todos' },
                    { value: 'pendientes', label: <>Por entregar {pendientesEntregaCount > 0 && <span className="apple-badge tone-warning apple-delivery-count">{pendientesEntregaCount}</span>}</> },
                ]} /></div>
            <div className="apple-section-heading"><h2>Pedidos activos</h2><span className="apple-badge">{pedidosActivosFiltrados.length}</span></div>
            {!pedidosActivosFiltrados.length ? <p className="apple-empty apple-card">{filtroEntrega === 'pendientes' ? '¡Todo entregado! No hay pedidos con entregas pendientes.' : 'No hay pedidos activos disponibles.'}</p> : <div className="apple-orders-grid">{pedidosActivosFiltrados.map(pedido => <article className={`apple-card apple-order-card${desktop && selected?.id === pedido.id ? ' is-selected' : ''}`} key={pedido.id}
                tabIndex={desktop ? 0 : undefined} aria-label={`Pedido #${pedido.id}${desktop ? ', seleccionar para ver resumen' : ''}`}
                onClick={() => { if (desktop) setSelectedId(pedido.id); }} onKeyDown={event => {
                    if (desktop && event.target === event.currentTarget && ['Enter', ' '].includes(event.key)) { event.preventDefault(); setSelectedId(pedido.id); }
                }}>
                <div className="apple-order-top"><div className="apple-order-identifiers"><h3 className="apple-badge">#{pedido.id}</h3><span className="apple-badge">{pedido.mesa?.numero == null ? 'Sin Mesa' : pedido.mesa.numero === 0 || pedido.mesa.descripcion?.toUpperCase() === 'PARA LLEVAR' ? 'Para Llevar' : pedido.mesa.es_juntada ? 'Mesa Juntada' : `Mesa ${pedido.mesa.numero}`}</span></div><strong className="apple-price">Bs. {(pedido.cuentas || []).reduce((sum, c) => sum + Number(c.total || 0), 0).toFixed(2)}</strong></div>
                <div className="apple-order-metadata"><span><UserRound size={14} aria-hidden="true" />{pedido.usuario?.persona?.nombre} {pedido.usuario?.persona?.apellido}</span><span>{pedido.cuentas?.map(c => c.nombre_cliente).filter(Boolean).join(' · ') || 'Sin Cliente'}</span><span><Clock size={14} aria-hidden="true" />{new Date(pedido.fecha_apertura).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></div>
                {Number(pedido.items_pendientes_entrega) > 0 ? <span className="apple-badge tone-warning apple-delivery-status">{pedido.items_pendientes_entrega} por entregar</span> : Number(pedido.total_items) > 0 && Number(pedido.items_pendientes_entrega) === 0 ? <span className="apple-badge tone-success apple-delivery-status">Entregado</span> : null}
                <div className="apple-mode-actions">{[{ mode: 'view', label: 'Ver', icon: Eye }, { mode: 'edit', label: 'Editar', icon: Pencil }, { mode: 'deliver', label: 'Entregar', icon: CheckCheck }].map(({ mode, label, icon }) => <button key={mode} className={`apple-button apple-order-action-${mode} ${mode === 'deliver' && Number(pedido.items_pendientes_entrega) > 0 ? 'tone-warning' : mode === 'edit' ? '' : 'secondary'}`} onClick={event => { event.stopPropagation(); handleAbrirPedido(pedido, mode); }}>{createElement(icon, { size: 16, 'aria-hidden': true })}{label}</button>)}</div>
            </article>)}</div>}
            <div className="apple-section-heading"><h2>Estado de Mesas</h2><LayoutGrid size={20} /></div>
            <div className="apple-tables-grid">{mesas.map(mesa => {
                const orders = pedidosActivos.filter(p => p.mesa?.id === mesa.id);
                const takeaway = mesa.numero === 0 || mesa.descripcion?.toUpperCase() === 'PARA LLEVAR';
                const pending = orders.reduce((sum, order) => sum + Number(order.items_pendientes_entrega || 0), 0);
                const units = orders.reduce((sum, order) => sum + Number(order.total_items || 0), 0);
                const status = mesa.estado?.nombre === 'RESERVADA' ? 'RESERVADA' : orders.length ? pending > 0 ? 'POR_ENTREGAR' : units > 0 ? 'POR_COBRAR' : 'OCUPADA' : mesa.estado?.nombre || 'DISPONIBLE';
                const label = { DISPONIBLE: 'Disponible', OCUPADA: 'Ocupada', RESERVADA: 'Reservada', POR_ENTREGAR: 'Por entregar', POR_COBRAR: 'Pendiente de cobro' }[status] || status;
                const oldest = orders.reduce((first, order) => !first || new Date(order.fecha_apertura) < new Date(first.fecha_apertura) ? order : first, null);
                return <button key={mesa.id} className={`apple-table-tile status-${status.toLowerCase()}${takeaway ? ' is-takeaway' : ''}${desktop && orders.some(order => order.id === selected?.id) ? ' is-selected' : ''}`} onClick={() => {
                    if (desktop && orders.length) setSelectedId(orders[0].id);
                    else if (orders.length === 1 || (!mesa.es_juntada && orders.length)) handleAbrirPedido(orders[0]);
                    else if (orders.length > 1) setFiltroBusqueda(takeaway ? 'llevar' : String(mesa.numero));
                }} aria-label={`${tableLabel(mesa)}, ${label}`} aria-pressed={desktop && orders.length ? orders.some(order => order.id === selected?.id) : undefined}>
                    <span className="apple-table-icon" aria-hidden="true">{takeaway ? <ShoppingBag size={23} /> : <LayoutGrid size={23} />}</span><strong>{takeaway ? 'Para Llevar' : mesa.es_juntada ? 'Mesa Juntada' : `Mesa ${mesa.numero}`}</strong>
                    <span className="apple-table-status"><i aria-hidden="true" />{label}</span>
                    {orders.length > 0 && <small>#{orders[0].id}{orders.length > 1 ? ` · ${orders.length} pedidos` : ' · 1 pedido'}</small>}
                    {orders.length > 0 && <div className="apple-table-details"><strong>Bs. {orders.reduce((sum, order) => sum + orderTotal(order), 0).toFixed(2)}</strong>
                        <span><Clock size={12} aria-hidden="true" />{elapsedTime(oldest.fecha_apertura, now)}</span>
                        <span><UserRound size={12} aria-hidden="true" />{[...new Set(orders.map(waiterName))].join(', ')}</span></div>}
                </button>;
            })}</div>
            </div><aside className="apple-card apple-order-inspector" aria-label="Resumen del pedido seleccionado">
                {selected ? <>
                    <p className="apple-eyebrow">PEDIDO SELECCIONADO</p>
                    <div className="apple-screen-heading"><h2>Pedido #{selected.id}</h2><span className="apple-badge">{tableLabel(selected.mesa)}</span></div>
                    <p className="apple-muted apple-inspector-meta"><UserRound size={15} aria-hidden="true" />{waiterName(selected)}<span>·</span>{elapsedTime(selected.fecha_apertura, now)}</p>
                    <DeliveryBadge pedido={selected} />
                    <strong className="apple-inspector-total apple-price">Bs. {orderTotal(selected).toFixed(2)}</strong>
                    <h3>Cuentas de clientes</h3>
                    <div className="apple-inspector-accounts">{(selected.cuentas || []).length ? selected.cuentas.map(cuenta => <div key={cuenta.id}>
                        <div><strong>{cuenta.nombre_cliente || 'Sin nombre'}</strong><span className={`apple-badge tone-${cuenta.estado?.id === 3 ? 'success' : 'warning'}`}>{cuenta.estado?.id === 3 ? 'Pagada' : cuenta.estado?.nombre || 'Pendiente'}</span></div>
                        <strong>Bs. {Number(cuenta.total || 0).toFixed(2)}</strong>
                    </div>) : <p className="apple-muted">Aún no hay cuentas en este pedido.</p>}</div>
                    <div className="apple-inspector-actions">
                        <button className={`apple-button${Number(selected.items_pendientes_entrega) > 0 ? ' tone-warning' : ''}`} onClick={() => handleAbrirPedido(selected, 'deliver')}><CheckCheck size={17} />Entregar</button>
                        <button className="apple-button" onClick={() => handleAbrirPedido(selected, 'edit')}><Pencil size={17} />Editar / Cobrar</button>
                        <button className="apple-button secondary" onClick={() => handleAbrirPedido(selected, 'view')}><Eye size={17} />Ver cuenta</button>
                    </div>
                </> : <div className="apple-empty"><LayoutGrid size={32} aria-hidden="true" /><h2>Tu turno, a la vista</h2><p>Selecciona un pedido para consultar sus cuentas y próximas acciones.</p></div>}
            </aside></div>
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
