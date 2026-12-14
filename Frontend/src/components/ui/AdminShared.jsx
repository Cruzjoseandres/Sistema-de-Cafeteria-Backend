import { Search, Pencil, Trash2 } from 'lucide-react';
import NotificationToast from '../NotificationToast';
import ConfirmModal from '../ConfirmModal';
import CafeDatePicker from './CafeDatePicker';
import { ListCardsSkeleton } from './Skeleton';

export function Feedback({ toast, hideToast, confirm }) {
    return <><NotificationToast {...toast} onClose={hideToast} />{confirm && <ConfirmModal show={confirm.show} message={confirm.message} onConfirm={confirm.onConfirm} confirmText={confirm.confirmText} confirmVariant={confirm.confirmVariant} />}</>;
}
export function PageHeading({ title, subtitle, action, actionLabel }) {
    return <div className="apple-screen-heading"><div><h1>{title}</h1>{subtitle && <p className="apple-muted">{subtitle}</p>}</div>{action && <button className="apple-button" onClick={action}>+ {actionLabel || 'Nuevo'}</button>}</div>;
}
export function SearchField({ value, onChange, placeholder = 'Buscar…' }) {
    return <label className="apple-search"><Search size={20} /><input type="search" aria-label={placeholder} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} /></label>;
}
export function EditDelete({ onEdit, onDelete, label }) {
    return <div className="apple-row"><button className="apple-button secondary" aria-label={`Editar ${label}`} onClick={onEdit}><Pencil size={16} />Editar</button><button className="apple-button danger-soft" aria-label={`Eliminar ${label}`} onClick={onDelete}><Trash2 size={16} />Eliminar</button></div>;
}
export function LoadingError({ loading, error, skeleton = <ListCardsSkeleton /> }) {
    return loading ? skeleton : error ? <p className="apple-alert danger" role="alert">{error}</p> : null;
}
export function MetricStrip({ metrics, className = '' }) {
    return <div className={`apple-metric-strip ${className}`}>{metrics.map(({ label, value }) => <div className="apple-card apple-metric" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>;
}
function toLocalIso(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function getDatePresets() {
    const now = new Date();
    const today = toLocalIso(now);
    const d7 = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
    const yearStart = new Date(now.getFullYear(), 0, 1);
    return [
        { id: 'today', label: 'Hoy', start: today, end: today },
        { id: '7d', label: '7 días', start: toLocalIso(d7), end: today },
        { id: 'month', label: 'Este mes', start: toLocalIso(monthStart), end: today },
        { id: 'prev-month', label: 'Mes anterior', start: toLocalIso(prevMonthStart), end: toLocalIso(prevMonthEnd) },
        { id: 'year', label: 'Este año', start: toLocalIso(yearStart), end: today },
        { id: 'all', label: 'Todo', start: '', end: '' },
    ];
}

export function DateRange({ startDate, endDate, setStartDate, setEndDate, onFilter, onClear, loading }) {
    const presets = getDatePresets();
    const applyPreset = (preset) => {
        setStartDate(preset.start);
        setEndDate(preset.end);
        if (!preset.start && !preset.end) {
            onClear();
        } else {
            onFilter(preset.start, preset.end);
        }
    };
    return <div className="apple-date-block">
        <div className="apple-chips apple-presets" role="group" aria-label="Rangos rápidos">
            {presets.map(preset => {
                const active = startDate === preset.start && endDate === preset.end;
                return <button key={preset.id} type="button" aria-pressed={active} disabled={loading} onClick={() => applyPreset(preset)}>{preset.label}</button>;
            })}
        </div>
        <form className="apple-date-range" onSubmit={e => { e.preventDefault(); onFilter(startDate || null, endDate || null); }}>
            <div className="apple-date-fields">
                <CafeDatePicker label="Desde" value={startDate} max={endDate || undefined} onChange={setStartDate} disabled={loading} />
                <CafeDatePicker label="Hasta" value={endDate} min={startDate || undefined} onChange={setEndDate} disabled={loading} />
            </div>
            <div className="apple-date-actions">
                <button type="button" className="apple-button secondary" onClick={onClear} disabled={loading}>Limpiar</button>
                <button type="submit" className="apple-button" disabled={loading}>Filtrar</button>
            </div>
        </form>
    </div>;
}
export function ActivityCards({ items }) {
    return <div className="apple-activity-list">{items.length ? items.map((order, index) => <article className="apple-card apple-activity-card" key={order.id || index}>
        <div className="apple-row-between"><strong>Pedido #{String(order.id).replace(/^#+/, '')}</strong><strong className="apple-price">Bs. {Number(order.amount || 0).toFixed(2)}</strong></div>
        <div className="apple-row-between"><p>{order.items || 'Sin artículos'}</p><span className={`apple-badge tone-${/completado|pagado/i.test(order.status) ? 'success' : /eliminado/i.test(order.status) ? 'danger' : 'warning'}`}>{order.status}</span></div>
        {order.justificativo && <p className="apple-alert danger">Motivo: {order.justificativo}</p>}
    </article>) : <p className="apple-empty">No hay actividad registrada.</p>}</div>;
}
