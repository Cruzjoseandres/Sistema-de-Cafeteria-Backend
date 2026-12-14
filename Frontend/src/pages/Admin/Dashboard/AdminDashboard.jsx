import { createElement, useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { QrCode, Plus, Package, ChartNoAxesCombined, Wallet, Banknote, Receipt, ChevronRight } from 'lucide-react';
import ReporteService from '../../../../services/ReporteService';
import { getUserInfo } from '../../../../utils/TokenUtilities';
import { PageHeading, ActivityCards, LoadingError } from '../../../components/ui/AdminShared';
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
    const cashSales = Number(kpis?.ventas_efectivo || 0);
    const qrSales = Number(kpis?.ventas_qr || 0);
    const paymentTotal = cashSales + qrSales;
    const cashPercent = paymentTotal > 0 ? Math.min(100, Math.max(0, cashSales / paymentTotal * 100)) : 0;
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
        <div className="apple-dashboard-kpis">{[
            { label: 'Ventas Hoy', value: `Bs. ${Number(kpis?.total_sales_today || 0).toFixed(2)}`, icon: Wallet, tone: 'coffee' },
            { label: 'Efectivo', value: `Bs. ${cashSales.toFixed(2)}`, icon: Banknote, tone: 'cash' },
            { label: 'QR', value: `Bs. ${qrSales.toFixed(2)}`, icon: QrCode, tone: 'qr' },
            { label: 'Pedidos', value: kpis?.orders_processed_today || 0, icon: Receipt, tone: 'coffee' },
        ].map(({ label, value, icon, tone }) => <div key={label} className="apple-card apple-dashboard-kpi"><span className={`apple-kpi-icon ${tone}`}>{createElement(icon, { size: 19, 'aria-hidden': true })}</span><span className="apple-muted">{label}</span><strong>{value}</strong></div>)}</div>
        {Number(kpis?.total_sales_today) > 0 && paymentTotal > 0 && <div className="apple-payment-mix" role="img" aria-label={`Efectivo ${cashPercent.toFixed(0)} por ciento, QR ${(100 - cashPercent).toFixed(0)} por ciento`}>
            <div className="apple-payment-mix-labels"><span>Efectivo {cashPercent.toFixed(0)}%</span><span>QR {(100 - cashPercent).toFixed(0)}%</span></div>
            <div className="apple-payment-mix-track"><span style={{ width: `${cashPercent}%` }} /></div>
        </div>}
        <div className="apple-section-heading"><h2>Acciones rápidas</h2></div>
        <div className="apple-quick-actions apple-dashboard-actions"><button onClick={() => navigate('/admin/ventas')}><Plus size={23} />Nueva Venta</button><button onClick={openQr}><QrCode size={23} />Código QR de Cobro</button><button onClick={() => navigate('/admin/productos')}><Package size={23} />Productos</button><button onClick={() => navigate('/admin/reportes')}><ChartNoAxesCombined size={23} />Reportes</button></div>
        <div className="apple-section-heading"><h2>Actividad Reciente</h2><Link className="apple-link-pill" to="/admin/actividad-reciente">Ver todo <ChevronRight size={15} strokeWidth={2.2} aria-hidden="true" /></Link></div>
        <ActivityCards items={[...(kpis?.recent_orders || [])].reverse()} />
        </>}
    </section>;
}
