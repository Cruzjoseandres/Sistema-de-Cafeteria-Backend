import { useState } from 'react';
import { useVentasProducto } from './useVentasProducto';
import { usePagination } from '../../../../hooks/usePagination';
import PaginationBar from '../../../../components/PaginationBar';
import { DateRange, MetricStrip, LoadingError } from '../../../../components/ui/AdminShared';

export default function VentasProducto() {
    const { data, loading, error, fetchData } = useVentasProducto();
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const pagination = usePagination(data);
    return <div><h2>Ventas por Producto</h2>
        <DateRange startDate={startDate} endDate={endDate} setStartDate={setStartDate} setEndDate={setEndDate} loading={loading} onFilter={() => fetchData(startDate || null, endDate || null)} onClear={() => { setStartDate(''); setEndDate(''); fetchData(null, null); }} />
        <MetricStrip metrics={[{ label: 'Productos', value: data.length }, { label: 'Unidades', value: data.reduce((sum, item) => sum + Number(item.cantidad_vendida || 0), 0) }, { label: 'Ingresos', value: `Bs. ${data.reduce((sum, item) => sum + Number(item.ingreso_generado || 0), 0).toFixed(2)}` }]} />
        <LoadingError loading={loading} error={error} />
        {!loading && !error && <><div className="apple-report-grid">{pagination.paginatedData.map((item, index) => <article className="apple-card apple-list-card" key={index}><h3>{item.producto}</h3><dl className="apple-data-list"><div><dt>Cantidad vendida</dt><dd>{item.cantidad_vendida} ud.</dd></div><div><dt>Ingreso generado</dt><dd className="apple-price">Bs. {Number(item.ingreso_generado).toFixed(2)}</dd></div></dl></article>)}</div>{!pagination.totalItems && <p className="apple-empty">No hay productos vendidos en el rango seleccionado.</p>}<PaginationBar {...pagination} /></>}
    </div>;
}
