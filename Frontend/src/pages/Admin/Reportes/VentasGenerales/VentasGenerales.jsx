import { useState } from 'react';
import { useVentasGenerales } from './useVentasGenerales';
import PaginationBar from '../../../../components/PaginationBar';
import { DateRange, MetricStrip, LoadingError } from '../../../../components/ui/AdminShared';
import { SalesTrendChart } from '../../../../components/ui/CafeCharts';

export default function VentasGenerales() {
    const { data, loading, error, totalIngresos, totalEfectivo, totalQr, pagination, fetchData } = useVentasGenerales();
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    return <div><h2>Ventas Generales</h2>
        <DateRange startDate={startDate} endDate={endDate} setStartDate={setStartDate} setEndDate={setEndDate} loading={loading} onFilter={(s = startDate, e = endDate) => fetchData(s || null, e || null)} onClear={() => { setStartDate(''); setEndDate(''); fetchData(null, null); }} />
        <MetricStrip metrics={[{ label: 'Efectivo', value: `Bs. ${totalEfectivo.toFixed(2)}` }, { label: 'QR', value: `Bs. ${totalQr.toFixed(2)}` }, { label: 'Total', value: `Bs. ${totalIngresos.toFixed(2)}` }]} />
        <LoadingError loading={loading} error={error} />
        {!loading && !error && <>
            <SalesTrendChart data={data} />
            <div className="apple-report-grid">{pagination.paginatedData.map((item, index) => <article className="apple-card apple-list-card" key={index}><h3>{item.fecha}</h3><dl className="apple-data-list"><div><dt>Efectivo</dt><dd>Bs. {Number(item.total_efectivo || 0).toFixed(2)}</dd></div><div><dt>QR</dt><dd>Bs. {Number(item.total_qr || 0).toFixed(2)}</dd></div><div><dt>Total del día</dt><dd className="apple-price">Bs. {Number(item.total_ventas).toFixed(2)}</dd></div></dl></article>)}</div>
            {!pagination.totalItems && <p className="apple-empty">No hay ventas en el rango seleccionado.</p>}
            <PaginationBar {...pagination} />
        </>}
    </div>;
}
