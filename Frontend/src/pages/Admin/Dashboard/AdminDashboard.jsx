import { useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { QrCode, Plus, Package, ChartNoAxesCombined } from 'lucide-react';
import ReporteService from '../../../../services/ReporteService';
import { getUserInfo } from '../../../../utils/TokenUtilities';
import { PageHeading, MetricStrip, ActivityCards, LoadingError } from '../../../components/ui/AdminShared';
import CafeDatePicker from '../../../components/ui/CafeDatePicker';
import { DashboardSkeleton } from '../../../components/ui/Skeleton';

export default function AdminDashboard() {
    const navigate = useNavigate();
    const { openQr } = useOutletContext();
    const [kpis, setKpis] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    useEffect(() => {
        let isActive = true;
        const fetchKpis = async () => {
            setLoading(true);
            try {
                const data = await ReporteService.getDashboardKpis(startDate, endDate);
                if (isActive) { setKpis(data); setError(''); }
            } catch (error) {
                if (isActive) { console.error('Error fetching dashboard KPIs:', error); setError('No se pudo cargar el resumen.'); }
            } finally { if (isActive) setLoading(false); }
        };
        fetchKpis();
        return () => { isActive = false; };
    }, [startDate, endDate]);
    const user = getUserInfo();
    return <section className="apple-page" aria-busy={loading}>
        <PageHeading title={`¡Buenos días, ${user?.persona?.nombre || 'Admin'}!`} subtitle="Esto es lo que sucede en tu cafetería hoy." />
        <div className="apple-date-range">
            <div className="apple-date-fields">
                <CafeDatePicker label="Desde" value={startDate} max={endDate || undefined} onChange={setStartDate} />
                <CafeDatePicker label="Hasta" value={endDate} min={startDate || undefined} onChange={setEndDate} />
            </div>
            {(startDate || endDate) && (
                <div className="apple-date-actions">
                    <button type="button" className="apple-button secondary" onClick={() => { setStartDate(''); setEndDate(''); }}>Limpiar</button>
                </div>
            )}
        </div>
        <LoadingError loading={loading && !kpis} error={error} skeleton={<DashboardSkeleton />} />
        {!(loading && !kpis) && <>
        <MetricStrip className="apple-kpi-grid" metrics={[{ label: 'Ventas Hoy', value: `Bs. ${Number(kpis?.total_sales_today || 0).toFixed(2)}` }, { label: 'Efectivo', value: `Bs. ${Number(kpis?.ventas_efectivo || 0).toFixed(2)}` }, { label: 'QR', value: `Bs. ${Number(kpis?.ventas_qr || 0).toFixed(2)}` }, { label: 'Pedidos', value: kpis?.orders_processed_today || 0 }]} />
        <div className="apple-section-heading"><h2>Acciones rápidas</h2></div>
        <div className="apple-quick-actions"><button onClick={() => navigate('/admin/ventas')}><Plus size={23} />Nueva Venta</button><button onClick={openQr}><QrCode size={23} />Código QR de Cobro</button><button onClick={() => navigate('/admin/productos')}><Package size={23} />Productos</button><button onClick={() => navigate('/admin/reportes')}><ChartNoAxesCombined size={23} />Reportes</button></div>
        <div className="apple-section-heading"><h2>Actividad Reciente</h2><Link to="/admin/actividad-reciente">Ver todo →</Link></div>
        <ActivityCards items={[...(kpis?.recent_orders || [])].reverse()} />
        </>}
    </section>;
}
