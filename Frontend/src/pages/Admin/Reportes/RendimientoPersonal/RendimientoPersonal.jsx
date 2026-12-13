import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRendimientoPersonal } from './useRendimientoPersonal';
import { usePagination } from '../../../../hooks/usePagination';
import PaginationBar from '../../../../components/PaginationBar';
import BottomSheet from '../../../../components/ui/BottomSheet';
import { DateRange, MetricStrip, LoadingError } from '../../../../components/ui/AdminShared';

export default function RendimientoPersonal() {
    const { data, loading, error, fetchData, pedidosMesero, loadingPedidos, showModal, selectedMesero, fetchPedidosMesero, closeModal } = useRendimientoPersonal();
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const navigate = useNavigate();
    const pagination = usePagination(data);
    const pedidosPagination = usePagination(pedidosMesero);
    return <div><h2>Rendimiento de Personal</h2>
        <DateRange startDate={startDate} endDate={endDate} setStartDate={setStartDate} setEndDate={setEndDate} loading={loading} onFilter={() => fetchData(startDate, endDate)} onClear={() => { setStartDate(''); setEndDate(''); fetchData('', ''); }} />
        <MetricStrip metrics={[{ label: 'Personal', value: data.length }, { label: 'Pedidos', value: data.reduce((sum, item) => sum + Number(item.pedidos_atendidos || 0), 0) }, { label: 'Ingresos', value: `Bs. ${data.reduce((sum, item) => sum + Number(item.total_recaudado || 0), 0).toFixed(2)}` }]} />
        <LoadingError loading={loading} error={error} />
        {!loading && !error && <><div className="apple-report-grid">{pagination.paginatedData.map((item, index) => <article className="apple-card apple-list-card" key={item.usuario_id || index}><h3>{item.mesero}</h3><dl className="apple-data-list"><div><dt>Pedidos atendidos</dt><dd>{item.pedidos_atendidos}</dd></div><div><dt>Total recaudado</dt><dd className="apple-price">Bs. {Number(item.total_recaudado || 0).toFixed(2)}</dd></div></dl><button className="apple-button secondary" disabled={loadingPedidos} onClick={() => fetchPedidosMesero(item.usuario_id, item.mesero)}>Ver pedidos →</button></article>)}</div>{!pagination.totalItems && <p className="apple-empty">No hay datos de rendimiento en este rango.</p>}<PaginationBar {...pagination} /></>}
        <BottomSheet open={showModal} onOpenChange={open => !open && closeModal()} title={`Pedidos Atendidos: ${selectedMesero || ''}`}>
            <LoadingError loading={loadingPedidos} />{!loadingPedidos && <><div className="apple-activity-list">{pedidosPagination.paginatedData.map(pedido => <article className="apple-card apple-list-card" key={pedido.id}><div className="apple-row-between"><h3>Pedido #{pedido.id}</h3><span className="apple-badge">{pedido.estado_nombre}</span></div><p className="apple-muted">{new Date(pedido.fecha).toLocaleString()} · Mesa {pedido.mesa_numero}</p><strong className="apple-price">Bs. {Number(pedido.total_recaudado || 0).toFixed(2)}</strong><button className="apple-button secondary" onClick={() => navigate(`/admin/pedido/${pedido.id}?mode=view`, { state: { from: '/admin/reportes' } })}>Ver Detalle</button></article>)}</div>{!pedidosPagination.totalItems && <p className="apple-empty">No se encontraron pedidos para este mesero en este rango.</p>}<PaginationBar {...pedidosPagination} /></>}
        </BottomSheet>
    </div>;
}
