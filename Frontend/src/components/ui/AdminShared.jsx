import { Search, Pencil, Trash2 } from 'lucide-react';
import NotificationToast from '../NotificationToast';
import ConfirmModal from '../ConfirmModal';
import CafeDatePicker from './CafeDatePicker';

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
export function LoadingError({ loading, error }) {
    return loading ? <p className="apple-empty" role="status">Cargando…</p> : error ? <p className="apple-alert danger" role="alert">{error}</p> : null;
}
export function MetricStrip({ metrics, className = '' }) {
    return <div className={`apple-metric-strip ${className}`}>{metrics.map(({ label, value }) => <div className="apple-card apple-metric" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>;
}
export function DateRange({ startDate, endDate, setStartDate, setEndDate, onFilter, onClear, loading }) {
    return <form className="apple-date-range" onSubmit={e => { e.preventDefault(); onFilter(); }}>
        <div className="apple-date-fields">
            <CafeDatePicker label="Desde" value={startDate} max={endDate || undefined} onChange={setStartDate} disabled={loading} />
            <CafeDatePicker label="Hasta" value={endDate} min={startDate || undefined} onChange={setEndDate} disabled={loading} />
        </div>
        <div className="apple-date-actions">
            <button type="button" className="apple-button secondary" onClick={onClear} disabled={loading}>Limpiar</button>
            <button type="submit" className="apple-button" disabled={loading}>Filtrar</button>
        </div>
    </form>;
}
export function ActivityCards({ items }) {
    return <div className="apple-activity-list">{items.length ? items.map((order, index) => <article className="apple-card apple-activity-card" key={order.id || index}>
        <div className="apple-row-between"><strong>Pedido #{String(order.id).replace(/^#+/, '')}</strong><strong className="apple-price">Bs. {Number(order.amount || 0).toFixed(2)}</strong></div>
        <div className="apple-row-between"><p>{order.items || 'Sin artículos'}</p><span className={`apple-badge tone-${/completado|pagado/i.test(order.status) ? 'success' : /eliminado/i.test(order.status) ? 'danger' : 'warning'}`}>{order.status}</span></div>
        {order.justificativo && <p className="apple-alert danger">Motivo: {order.justificativo}</p>}
    </article>) : <p className="apple-empty">No hay actividad registrada.</p>}</div>;
}
