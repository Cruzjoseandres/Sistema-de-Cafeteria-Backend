import { useMemo, useState } from 'react';
import SegmentedControl from './SegmentedControl';

const SHORT_MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const FULL_MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

function formatDayShort(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return iso || '';
    const [, m, d] = iso.slice(0, 10).split('-').map(Number);
    return `${d} ${SHORT_MONTHS[m - 1] || ''}`;
}

function formatDayFull(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return iso || '';
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    return `${d} de ${FULL_MONTHS[m - 1] || ''} ${y}`;
}

function formatMonthShort(ym) {
    const [y, m] = ym.split('-').map(Number);
    return `${SHORT_MONTHS[m - 1] || ''} ${String(y).slice(-2)}`;
}

function formatMonthFull(ym) {
    const [y, m] = ym.split('-').map(Number);
    return `${FULL_MONTHS[m - 1] || ''} ${y}`;
}

export function SalesTrendChart({ data = [] }) {
    const [granularity, setGranularity] = useState('month'); // 'day' | 'month'
    const [selectedKey, setSelectedKey] = useState(null);

    const series = useMemo(() => {
        const sorted = [...data]
            .filter(item => item?.fecha)
            .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));

        if (granularity === 'day') {
            return sorted.map(item => ({
                key: String(item.fecha).slice(0, 10),
                shortLabel: formatDayShort(item.fecha),
                fullLabel: formatDayFull(item.fecha),
                efectivo: Number(item.total_efectivo || 0),
                qr: Number(item.total_qr || 0),
                total: Number(item.total_ventas || 0),
                daysCount: 1,
            }));
        }

        const byMonth = new Map();
        for (const item of sorted) {
            const ym = String(item.fecha).slice(0, 7);
            const curr = byMonth.get(ym) || { key: ym, shortLabel: formatMonthShort(ym), fullLabel: formatMonthFull(ym), efectivo: 0, qr: 0, total: 0, daysCount: 0 };
            curr.efectivo += Number(item.total_efectivo || 0);
            curr.qr += Number(item.total_qr || 0);
            curr.total += Number(item.total_ventas || 0);
            curr.daysCount += 1;
            byMonth.set(ym, curr);
        }
        return Array.from(byMonth.values());
    }, [data, granularity]);

    if (!series.length) return null;

    const activeIdx = Math.max(0, series.findIndex(item => item.key === selectedKey));
    const effectiveIdx = selectedKey && series.some(item => item.key === selectedKey) ? activeIdx : series.length - 1;
    const active = series[effectiveIdx];
    const previous = effectiveIdx > 0 ? series[effectiveIdx - 1] : null;
    const deltaPct = previous && previous.total > 0 ? ((active.total - previous.total) / previous.total) * 100 : null;

    const maxTotal = Math.max(...series.map(s => s.total), 1);
    const totalAll = series.reduce((sum, s) => sum + s.total, 0);
    const totalEfAll = series.reduce((sum, s) => sum + s.efectivo, 0);
    const avgPerUnit = totalAll / series.length;
    const best = series.reduce((top, curr) => (curr.total > top.total ? curr : top), series[0]);

    const efShare = active.total > 0 ? Math.round((active.efectivo / active.total) * 100) : 0;
    const qrShare = active.total > 0 ? 100 - efShare : 0;
    const efAllShare = totalAll > 0 ? Math.round((totalEfAll / totalAll) * 100) : 0;
    const qrAllShare = totalAll > 0 ? 100 - efAllShare : 0;

    return (
        <section className="apple-card apple-chart-card" aria-label="Evolución interactiva de ventas">
            <div className="apple-chart-top">
                <div>
                    <span className="apple-chart-eyebrow">Evolución de ventas</span>
                    <h3 className="apple-chart-period">{active.fullLabel}</h3>
                </div>
                <SegmentedControl
                    value={granularity}
                    onChange={val => { setGranularity(val); setSelectedKey(null); }}
                    label="Agrupación de ventas"
                    options={[{ value: 'day', label: 'Por Día' }, { value: 'month', label: 'Por Mes' }]}
                />
            </div>

            <div className="apple-chart-inspector">
                <div className="apple-chart-main-val">
                    <strong className="apple-tnum">Bs. {active.total.toFixed(2)}</strong>
                    {deltaPct !== null && (
                        <span className={`apple-badge tone-${deltaPct >= 0 ? 'success' : 'danger'}`}>
                            {deltaPct >= 0 ? '↑' : '↓'} {Math.abs(deltaPct).toFixed(1)}% vs {previous.shortLabel}
                        </span>
                    )}
                </div>
                <div className="apple-chart-legend">
                    <span><i className="dot-efectivo" />Efectivo: <strong className="apple-tnum">Bs. {active.efectivo.toFixed(2)}</strong> ({efShare}%)</span>
                    <span><i className="dot-qr" />QR: <strong className="apple-tnum">Bs. {active.qr.toFixed(2)}</strong> ({qrShare}%)</span>
                </div>
            </div>

            <div className="apple-bars-scroll" role="list" aria-label="Barras de ventas">
                {series.map((item, idx) => {
                    const isSelected = idx === effectiveIdx;
                    const heightPct = Math.max(6, Math.round((item.total / maxTotal) * 100));
                    const efPct = item.total > 0 ? (item.efectivo / item.total) * 100 : 0;
                    const qrPct = item.total > 0 ? (item.qr / item.total) * 100 : 0;
                    return (
                        <button
                            key={item.key}
                            type="button"
                            role="listitem"
                            className={`apple-bar-col ${isSelected ? 'is-selected' : 'is-dimmed'}`}
                            onClick={() => setSelectedKey(item.key)}
                            aria-pressed={isSelected}
                            aria-label={`${item.fullLabel}: Bs. ${item.total.toFixed(2)}`}
                        >
                            <span className="apple-bar-track">
                                <span className="apple-bar-stack" style={{ height: `${heightPct}%` }}>
                                    {qrPct > 0 && <span className="apple-bar-qr" style={{ height: `${qrPct}%` }} />}
                                    {efPct > 0 && <span className="apple-bar-ef" style={{ height: `${efPct}%` }} />}
                                </span>
                            </span>
                            <span className="apple-bar-label">{item.shortLabel}</span>
                        </button>
                    );
                })}
            </div>

            <div className="apple-chart-insights">
                <div>
                    <span>Promedio / {granularity === 'month' ? 'mes' : 'día'}</span>
                    <strong className="apple-tnum">Bs. {avgPerUnit.toFixed(2)}</strong>
                </div>
                <div>
                    <span>Mejor {granularity === 'month' ? 'mes' : 'día'} ({best.shortLabel})</span>
                    <strong className="apple-tnum">Bs. {best.total.toFixed(2)}</strong>
                </div>
                <div className="apple-chart-split">
                    <span>Efectivo {efAllShare}% · QR {qrAllShare}%</span>
                    <div className="apple-split-track" aria-hidden="true">
                        <div className="apple-split-ef" style={{ width: `${efAllShare}%` }} />
                        <div className="apple-split-qr" style={{ width: `${qrAllShare}%` }} />
                    </div>
                </div>
            </div>
        </section>
    );
}

export function RankedBarChart({
    title,
    items = [],
    modeOptions,
    activeMode,
    onModeChange,
    emptyText = 'Sin datos suficientes para graficar.',
}) {
    const [selectedId, setSelectedId] = useState(null);
    if (!items.length) return <p className="apple-empty">{emptyText}</p>;

    const topItems = items.slice(0, 8);
    const maxVal = Math.max(...topItems.map(i => i.value), 1);
    const totalVal = items.reduce((sum, i) => sum + i.value, 0);
    const active = topItems.find(i => i.id === selectedId) || topItems[0];
    const activeShare = totalVal > 0 ? ((active.value / totalVal) * 100).toFixed(1) : '0.0';

    return (
        <section className="apple-card apple-chart-card" aria-label={title}>
            <div className="apple-chart-top">
                <div>
                    <span className="apple-chart-eyebrow">{title}</span>
                    <h3 className="apple-chart-period">{active.label}</h3>
                </div>
                {modeOptions && (
                    <SegmentedControl value={activeMode} onChange={onModeChange} label={title} options={modeOptions} />
                )}
            </div>

            <div className="apple-chart-inspector">
                <div className="apple-chart-main-val">
                    <strong className="apple-tnum">{active.formattedValue}</strong>
                    <span className="apple-badge">{activeShare}% del total</span>
                </div>
                {active.detail && <p className="apple-muted" style={{ margin: 0, fontSize: '.82rem' }}>{active.detail}</p>}
            </div>

            <div className="apple-hbar-list">
                {topItems.map((item, idx) => {
                    const isSelected = item.id === active.id;
                    const widthPct = Math.max(5, Math.round((item.value / maxVal) * 100));
                    return (
                        <button
                            key={item.id}
                            type="button"
                            className={`apple-hbar-row ${isSelected ? 'is-selected' : ''}`}
                            onClick={() => setSelectedId(item.id)}
                            aria-pressed={isSelected}
                        >
                            <div className="apple-row-between">
                                <span className="apple-hbar-name"><em>{idx + 1}.</em> {item.label}</span>
                                <strong className="apple-tnum apple-hbar-val">{item.formattedValue}</strong>
                            </div>
                            <div className="apple-hbar-track">
                                <div className="apple-hbar-fill" style={{ width: `${widthPct}%` }} />
                            </div>
                        </button>
                    );
                })}
            </div>
        </section>
    );
}
