import { useEffect, useState } from 'react';
import { matchesActivityStatus } from './activityFilter';
import ReporteService from '../../../../services/ReporteService';
import { usePagination } from '../../../hooks/usePagination';
import PaginationBar from '../../../components/PaginationBar';
import SegmentedControl from '../../../components/ui/SegmentedControl';
import { PageHeading, SearchField, ActivityCards, LoadingError } from '../../../components/ui/AdminShared';

export default function AdminActividad() {
    const [actividad, setActividad] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('Todos');
    useEffect(() => {
        const fetchActividad = async () => {
            try { setActividad(await ReporteService.getActividadReciente()); }
            catch (error) { console.error('Error fetching actividad:', error); setError('No se pudo cargar la actividad.'); }
            finally { setLoading(false); }
        };
        fetchActividad();
    }, []);
    const filtered = actividad.filter(order => `${order.id} ${order.items || ''} ${order.justificativo || ''}`.toLowerCase().includes(search.toLowerCase()) && matchesActivityStatus(order, status));
    const pagination = usePagination(filtered);
    return <section className="apple-page"><PageHeading title="Actividad Reciente" subtitle="Cada movimiento, con todos sus detalles." />
        <div className="apple-order-filters"><SearchField value={search} onChange={setSearch} placeholder="Buscar pedido, artículos o motivo…" /><SegmentedControl value={status} onChange={setStatus} options={['Todos', 'Completados', 'Pendientes', 'Eliminados']} label="Estado de la actividad" /></div>
        <LoadingError loading={loading} error={error} />{!loading && !error && <><ActivityCards items={pagination.paginatedData} /><PaginationBar {...pagination} /></>}
    </section>;
}
