import { Search, Clock, ChevronRight } from 'lucide-react';
import { useMeseroMisPedidos } from './useMeseroMisPedidos';
import PaginationBar from '../../../components/PaginationBar';
import SegmentedControl from '../../../components/ui/SegmentedControl';
import { ListCardsSkeleton } from '../../../components/ui/Skeleton';

const MeseroMisPedidos = () => {
    const { pedidos, loading, error, filterStatus, setFilterStatus, searchTerm, setSearchTerm, handleViewPedido, pagination } = useMeseroMisPedidos();
    return <main className="apple-ui apple-page">
        <div className="apple-page-heading"><p className="apple-eyebrow">CADA PEDIDO, A MANO</p><h1>Mis Pedidos</h1><p className="apple-muted">Revisa los pedidos de tu turno.</p></div>
        <div className="apple-order-filters"><label className="apple-search"><Search size={20} /><input type="search" placeholder="Buscar por pedido o mesa..." aria-label="Buscar pedidos" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} /></label>
            <SegmentedControl value={filterStatus} onChange={setFilterStatus} options={['Todos', 'Activos', 'Por entregar', 'Completados']} label="Estado de los pedidos" /></div>
        {loading ? <ListCardsSkeleton /> : error ? <p role="alert" className="apple-alert danger">{error}</p> : !pedidos.length ? <p className="apple-empty apple-card">No tienes pedidos registrados.</p> : <><div className="apple-orders-grid">{pagination.paginatedData.map(pedido => {
            const paid = pedido.estado?.id === 3 || ['INACTIVO', 'COMPLETADO', 'PAGADO'].includes(pedido.estado?.nombre);
            return <button className="apple-card apple-order-card apple-order-link" key={pedido.id} onClick={() => handleViewPedido(pedido.id)}>
                <div className="apple-screen-heading"><span className="apple-badge">{pedido.mesa?.numero == null ? 'Sin Mesa' : pedido.mesa.es_juntada ? 'Mesa Juntada' : `Mesa ${pedido.mesa.numero}`}</span><span className={`apple-badge tone-${paid ? 'success' : 'warning'}`}>{paid ? 'Cobrado' : 'Pendiente'}</span></div>
                <h2>Pedido #{pedido.id}</h2><p className="apple-order-client">{(pedido.cuentas || []).map(c => c.nombre_cliente).join(' · ')}</p>
                {Number(pedido.items_pendientes_entrega) > 0 && <span className="apple-badge tone-warning apple-delivery-status">{pedido.items_pendientes_entrega} por entregar</span>}
                <p className="apple-order-meta"><Clock size={15} />{new Date(pedido.created_at || pedido.fecha_apertura).toLocaleString()}</p>
                <div className="apple-order-summary"><strong className="apple-price">Bs. {(pedido.cuentas || []).reduce((sum, c) => sum + Number(c.total || 0), 0).toFixed(2)}</strong><span className="apple-link-pill">{filterStatus === 'Por entregar' ? 'Entregar' : 'Ver detalles'} <ChevronRight size={15} strokeWidth={2.2} aria-hidden="true" /></span></div>
            </button>;
        })}</div><PaginationBar {...pagination} /></>}
    </main>;
};
export default MeseroMisPedidos;
