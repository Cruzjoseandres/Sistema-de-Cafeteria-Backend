import { useState, useEffect } from 'react';
import { getPedidosEliminados } from '../../../../../services/ReporteService';
import { usePagination } from '../../../../hooks/usePagination';
import PaginationBar from '../../../../components/PaginationBar';
import { DateRange, MetricStrip, SearchField, LoadingError } from '../../../../components/ui/AdminShared';

export default function PedidosEliminados() {
    const [pedidos, setPedidos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const fetchPedidos = async (start = null, end = null) => {
        try { setLoading(true); setPedidos(await getPedidosEliminados(start, end)); setError(''); }
        catch (error) { console.error('Error cargando pedidos eliminados:', error); setError('No se pudieron cargar los pedidos eliminados.'); }
        finally { setLoading(false); }
    };
    useEffect(() => { fetchPedidos(); }, []);
    const filteredPedidos = pedidos.filter(p => p.responsable?.toLowerCase().includes(searchTerm.toLowerCase()) || p.id.toString().includes(searchTerm) || p.justificativo?.toLowerCase().includes(searchTerm.toLowerCase()));
    const pagination = usePagination(filteredPedidos);
    return <div><h2>Pedidos Eliminados</h2>
        <DateRange startDate={startDate} endDate={endDate} setStartDate={setStartDate} setEndDate={setEndDate} loading={loading} onFilter={(s = startDate, e = endDate) => fetchPedidos(s || null, e || null)} onClear={() => { setStartDate(''); setEndDate(''); fetchPedidos(null, null); }} />
        <SearchField value={searchTerm} onChange={setSearchTerm} placeholder="Buscar por pedido, responsable o motivo…" />
        <MetricStrip metrics={[{ label: 'Eliminados', value: pedidos.length }, { label: 'Responsables', value: new Set(pedidos.map(p => p.responsable).filter(Boolean)).size }, { label: 'Con motivo', value: pedidos.filter(p => p.justificativo).length }]} />
        <LoadingError loading={loading} error={error} />
        {!loading && !error && <><div className="apple-report-grid">{pagination.paginatedData.map(pedido => <article className="apple-card apple-list-card" key={pedido.id}><h3>Pedido #{String(pedido.id).replace(/^#+/, '')}</h3><p className="apple-muted">{new Date(pedido.fecha).toLocaleString()}</p><p><strong>Responsable:</strong> {pedido.responsable}</p><div className="apple-alert danger apple-full-reason"><strong>Motivo registrado</strong><p>{pedido.justificativo || 'Sin justificativo registrado'}</p></div></article>)}</div>{!pagination.totalItems && <p className="apple-empty">No se encontraron pedidos eliminados.</p>}<PaginationBar {...pagination} /></>}
    </div>;
}
