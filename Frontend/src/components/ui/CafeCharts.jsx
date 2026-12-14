import { useMemo, useState } from 'react';
import { BarChart3, TrendingUp } from 'lucide-react';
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

function formatCompactBs(val) {
    const n = Number(val || 0);
    if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
    return n.toFixed(0);
}

function buildSmoothPath(points) {
    if (!points.length) return '';
    if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[i];
        const p1 = points[i + 1];
        const midX = (p0.x + p1.x) / 2;
        d += ` C ${midX} ${p0.y}, ${midX} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
}

export function SalesTrendChart({ data = [] }) {
    const [granularity, setGranularity] = useState('month'); // 'day' | 'month'
    const [chartType, setChartType] = useState('bars'); // 'bars' | 'area'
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
            }));
        }

        const byMonth = new Map();
        for (const item of sorted) {
            const ym = String(item.fecha).slice(0, 7);
            const curr = byMonth.get(ym) || { key: ym, shortLabel: formatMonthShort(ym), fullLabel: formatMonthFull(ym), efectivo: 0, qr: 0, total: 0 };
            curr.efectivo += Number(item.total_efectivo || 0);
            curr.qr += Number(item.total_qr || 0);
            curr.total += Number(item.total_ventas || 0);
            byMonth.set(ym, curr);
        }
        return Array.from(byMonth.values());
    }, [data, granularity]);

    if (!series.length) return null;

    const foundIdx = selectedKey ? series.findIndex(item => item.key === selectedKey) : -1;
    const effectiveIdx = foundIdx >= 0 ? foundIdx : series.length - 1;
    const active = series[effectiveIdx];
    const previous = effectiveIdx > 0 ? series[effectiveIdx - 1] : null;
    const deltaPct = previous && previous.total > 0 ? ((active.total - previous.total) / previous.total) * 100 : null;

    const rawMax = Math.max(...series.map(s => s.total), 1);
    const maxTotal = rawMax * 1.14; // headroom for value labels
    const totalAll = series.reduce((sum, s) => sum + s.total, 0);
    const totalEfAll = series.reduce((sum, s) => sum + s.efectivo, 0);
    const avgPerUnit = totalAll / series.length;
    const best = series.reduce((top, curr) => (curr.total > top.total ? curr : top), series[0]);

    const efShare = active.total > 0 ? Math.round((active.efectivo / active.total) * 100) : 0;
    const qrShare = active.total > 0 ? 100 - efShare : 0;
    const efAllShare = totalAll > 0 ? Math.round((totalEfAll / totalAll) * 100) : 0;
    const qrAllShare = totalAll > 0 ? 100 - efAllShare : 0;

    // SVG coordinate system (clean full-width responsive canvas)
    const vbWidth = Math.max(560, series.length * 76);
    const vbHeight = 228;
    const padLeft = 18;
    const padRight = 54;
    const padTop = 26;
    const padBottom = 32;
    const plotW = vbWidth - padLeft - padRight;
    const plotH = vbHeight - padTop - padBottom;
    const stepX = plotW / Math.max(series.length, 1);
    const barW = Math.min(46, Math.max(18, stepX * 0.44));

    const yFor = (val) => padTop + plotH - (val / maxTotal) * plotH;
    const avgY = yFor(avgPerUnit);

    const points = series.map((item, idx) => ({
        ...item,
        idx,
        x: series.length === 1 ? padLeft + plotW / 2 : padLeft + stepX * idx + stepX / 2,
        y: yFor(item.total),
    }));

    const linePath = buildSmoothPath(points);
    const areaPath = points.length
        ? `${linePath} L ${points[points.length - 1].x} ${padTop + plotH} L ${points[0].x} ${padTop + plotH} Z`
        : '';

    const yTicks = [
        { val: rawMax, y: yFor(rawMax), label: formatCompactBs(rawMax) },
        { val: rawMax / 2, y: yFor(rawMax / 2), label: formatCompactBs(rawMax / 2) },
        { val: 0, y: padTop + plotH, label: '0' },
    ];

    return (
        <section className="apple-card apple-chart-card" aria-label="Evolución interactiva de ventas">
            <div className="apple-chart-top">
                <div>
                    <span className="apple-chart-eyebrow">Evolución de ventas</span>
                    <h3 className="apple-chart-period">{active.fullLabel}</h3>
                </div>
                <div className="apple-chart-controls">
                    <SegmentedControl
                        value={granularity}
                        onChange={val => { setGranularity(val); setSelectedKey(null); }}
                        label="Agrupación de ventas"
                        options={[{ value: 'day', label: 'Por Día' }, { value: 'month', label: 'Por Mes' }]}
                    />
                    <div className="apple-chart-mode-toggle" role="group" aria-label="Tipo de gráfica">
                        <button type="button" aria-pressed={chartType === 'bars'} aria-label="Vista en barras" onClick={() => setChartType('bars')}>
                            <BarChart3 size={16} />
                        </button>
                        <button type="button" aria-pressed={chartType === 'area'} aria-label="Vista en línea y área" onClick={() => setChartType('area')}>
                            <TrendingUp size={16} />
                        </button>
                    </div>
                </div>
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

            <div className="apple-svg-scroll">
                <svg
                    className="apple-sales-svg"
                    viewBox={`0 0 ${vbWidth} ${vbHeight}`}
                    style={{ minWidth: series.length > 7 ? `${series.length * 64}px` : '100%' }}
                    role="img"
                    aria-label="Gráfica interactiva de ventas"
                >
                    <defs>
                        <linearGradient id="cafeAreaGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.26" />
                            <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0.01" />
                        </linearGradient>
                    </defs>

                    {/* Subtle horizontal gridlines + right Y-axis labels */}
                    {yTicks.map((tick, i) => (
                        <g key={i}>
                            <line x1={padLeft} y1={tick.y} x2={vbWidth - padRight} y2={tick.y} stroke="rgba(var(--cafe-border-rgb),0.09)" strokeWidth="1" />
                            <text x={vbWidth - padRight + 8} y={tick.y + 4} fill="var(--color-muted)" fontSize="11" fontWeight="600" className="apple-tnum">
                                {tick.label}
                            </text>
                        </g>
                    ))}

                    {/* Average reference line */}
                    {series.length > 1 && (
                        <g>
                            <line
                                x1={padLeft}
                                y1={avgY}
                                x2={vbWidth - padRight}
                                y2={avgY}
                                stroke="rgba(var(--cafe-border-rgb),0.35)"
                                strokeWidth="1.2"
                                strokeDasharray="4 4"
                            />
                            <rect x={padLeft} y={Math.max(4, avgY - 18)} width="92" height="17" rx="8" fill="var(--color-warm)" />
                            <text x={padLeft + 7} y={Math.max(16, avgY - 6)} fill="var(--color-coffee)" fontSize="10" fontWeight="700" className="apple-tnum">
                                Prom. Bs {formatCompactBs(avgPerUnit)}
                            </text>
                        </g>
                    )}

                    {/* AREA / LINE MODE */}
                    {chartType === 'area' && (
                        <g>
                            <path d={areaPath} fill="url(#cafeAreaGrad)" />
                            <path d={linePath} fill="none" stroke="var(--color-accent)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                            {points.map(pt => {
                                const isSel = pt.idx === effectiveIdx;
                                return (
                                    <g key={pt.key} className="apple-svg-hit" onClick={() => setSelectedKey(pt.key)} onMouseEnter={() => setSelectedKey(pt.key)}>
                                        <rect x={pt.x - stepX / 2} y={padTop} width={stepX} height={plotH + padBottom} fill="transparent" />
                                        {isSel && (
                                            <line x1={pt.x} y1={padTop} x2={pt.x} y2={padTop + plotH} stroke="rgba(180,66,10,0.28)" strokeWidth="1.5" strokeDasharray="3 3" />
                                        )}
                                        <text
                                            x={pt.x}
                                            y={Math.max(14, pt.y - 12)}
                                            textAnchor="middle"
                                            fill={isSel ? 'var(--color-accent)' : 'var(--color-muted)'}
                                            fontSize={isSel ? '11.5' : '10.5'}
                                            fontWeight={isSel ? '750' : '600'}
                                            className="apple-tnum"
                                        >
                                            {formatCompactBs(pt.total)}
                                        </text>
                                        <circle
                                            cx={pt.x}
                                            cy={pt.y}
                                            r={isSel ? 6.5 : 4.2}
                                            fill={isSel ? 'var(--color-accent)' : 'var(--color-card)'}
                                            stroke="var(--color-accent)"
                                            strokeWidth={isSel ? 2.5 : 2}
                                        />
                                        <text
                                            x={pt.x}
                                            y={vbHeight - 10}
                                            textAnchor="middle"
                                            fill={isSel ? 'var(--color-accent)' : 'var(--color-muted)'}
                                            fontSize="11.5"
                                            fontWeight={isSel ? '750' : '600'}
                                        >
                                            {pt.shortLabel}
                                        </text>
                                    </g>
                                );
                            })}
                        </g>
                    )}

                    {/* BARS MODE */}
                    {chartType === 'bars' && (
                        <g>
                            {points.map(pt => {
                                const isSel = pt.idx === effectiveIdx;
                                const totalH = Math.max(6, (pt.total / maxTotal) * plotH);
                                const efH = pt.total > 0 ? (pt.efectivo / pt.total) * totalH : 0;
                                const qrH = Math.max(0, totalH - efH);
                                const topY = padTop + plotH - totalH;
                                const xLeft = pt.x - barW / 2;
                                const clipId = `bar-clip-${pt.idx}`;
                                return (
                                    <g
                                        key={pt.key}
                                        className="apple-svg-hit"
                                        opacity={isSel ? 1 : 0.62}
                                        onClick={() => setSelectedKey(pt.key)}
                                        onMouseEnter={() => setSelectedKey(pt.key)}
                                    >
                                        <rect x={pt.x - stepX / 2} y={padTop} width={stepX} height={plotH + padBottom} fill="transparent" />
                                        <defs>
                                            <clipPath id={clipId}>
                                                <rect x={xLeft} y={topY} width={barW} height={totalH} rx="8" />
                                            </clipPath>
                                        </defs>
                                        {isSel && (
                                            <rect x={xLeft - 4} y={topY - 4} width={barW + 8} height={totalH + 8} rx="11" fill="rgba(180,66,10,0.10)" />
                                        )}
                                        <g clipPath={`url(#${clipId})`}>
                                            {qrH > 0 && <rect x={xLeft} y={topY} width={barW} height={qrH + 1} fill="#D97706" />}
                                            {efH > 0 && <rect x={xLeft} y={topY + qrH} width={barW} height={efH} fill="var(--color-accent)" />}
                                        </g>
                                        <text
                                            x={pt.x}
                                            y={Math.max(14, topY - 8)}
                                            textAnchor="middle"
                                            fill={isSel ? 'var(--color-accent)' : 'var(--cafe-chart-ink)'}
                                            fontSize={isSel ? '11.5' : '10.5'}
                                            fontWeight={isSel ? '750' : '600'}
                                            className="apple-tnum"
                                        >
                                            {formatCompactBs(pt.total)}
                                        </text>
                                        <text
                                            x={pt.x}
                                            y={vbHeight - 10}
                                            textAnchor="middle"
                                            fill={isSel ? 'var(--color-accent)' : 'var(--color-muted)'}
                                            fontSize="11.5"
                                            fontWeight={isSel ? '750' : '600'}
                                        >
                                            {pt.shortLabel}
                                        </text>
                                    </g>
                                );
                            })}
                        </g>
                    )}
                </svg>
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
                    <span>Mix del período · Efectivo {efAllShare}% · QR {qrAllShare}%</span>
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
