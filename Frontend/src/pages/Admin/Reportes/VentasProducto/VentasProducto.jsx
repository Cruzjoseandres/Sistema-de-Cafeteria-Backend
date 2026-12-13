import { useMemo, useState } from 'react';
import { useVentasProducto } from './useVentasProducto';
import { usePagination } from '../../../../hooks/usePagination';
import PaginationBar from '../../../../components/PaginationBar';
import { DateRange, MetricStrip, LoadingError } from '../../../../components/ui/AdminShared';
import { RankedBarChart } from '../../../../components/ui/CafeCharts';

export default function VentasProducto() {
    const { data, loading, error, fetchData } = useVentasProducto();
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [rankMode, setRankMode] = useState('ingresos'); // 'ingresos' | 'unidades'
    const pagination = usePagination(data);

    const chartItems = useMemo(() => {
        return [...data]
            .map((item, idx) => {
                const unidades = Number(item.cantidad_vendida || 0);
                const ingresos = Number(item.ingreso_generado || 0);
                const avgPrice = unidades > 0 ? ingresos / unidades : 0;
                return {
                    id: `${item.producto}-${idx}`,
                    label: item.producto,
                    value: rankMode === 'ingresos' ? ingresos : unidades,
                    formattedValue: rankMode === 'ingresos' ? `Bs. ${ingresos.toFixed(2)}` : `${unidades} ud.`,
                    detail: `${unidades} unidades · Ingresos Bs. ${ingresos.toFixed(2)} · Prom. Bs. ${avgPrice.toFixed(2)} c/u`,
                };
            })
            .sort((a, b) => b.value - a.value);
    }, [data, rankMode]);

    return <div><h2>Ventas por Producto</h2>
        <DateRange startDate={startDate} endDate={endDate} setStartDate={setStartDate} setEndDate={setEndDate} loading={loading} onFilter={(s = startDate, e = endDate) => fetchData(s || null, e || null)} onClear={() => { setStartDate(''); setEndDate(''); fetchData(null, null); }} />
        <MetricStrip metrics={[{ label: 'Productos', value: data.length }, { label: 'Unidades', value: data.reduce((sum, item) => sum + Number(item.cantidad_vendida || 0), 0) }, { label: 'Ingresos', value: `Bs. ${data.reduce((sum, item) => sum + Number(item.ingreso_generado || 0), 0).toFixed(2)}` }]} />
        <LoadingError loading={loading} error={error} />
        {!loading && !error && <>
            {chartItems.length > 0 && (
                <RankedBarChart
                    title="Top Productos"
                    items={chartItems}
                    activeMode={rankMode}
                    onModeChange={setRankMode}
                    modeOptions={[{ value: 'ingresos', label: 'Ingresos' }, { value: 'unidades', label: 'Unidades' }]}
                />
            )}
            <div className="apple-report-grid">{pagination.paginatedData.map((item, index) => <article className="apple-card apple-list-card" key={index}><h3>{item.producto}</h3><dl className="apple-data-list"><div><dt>Cantidad vendida</dt><dd>{item.cantidad_vendida} ud.</dd></div><div><dt>Ingreso generado</dt><dd className="apple-price">Bs. {Number(item.ingreso_generado).toFixed(2)}</dd></div></dl></article>)}</div>
            {!pagination.totalItems && <p className="apple-empty">No hay productos vendidos en el rango seleccionado.</p>}
            <PaginationBar {...pagination} />
        </>}
    </div>;
}
