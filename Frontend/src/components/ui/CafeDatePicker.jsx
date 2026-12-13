import { useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import BottomSheet from './BottomSheet';

const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const WEEKDAYS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

function parseIso(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
}

function toIso(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function formatDisplay(iso) {
    const parsed = parseIso(iso);
    if (!parsed) return '';
    return `${String(parsed.getDate()).padStart(2, '0')}/${String(parsed.getMonth() + 1).padStart(2, '0')}/${parsed.getFullYear()}`;
}

export default function CafeDatePicker({ label, value, onChange, min, max, placeholder = 'dd/mm/aaaa', disabled = false }) {
    const [open, setOpen] = useState(false);
    const todayIso = useMemo(() => toIso(new Date()), []);
    const initialDate = parseIso(value) || new Date();
    const [viewYear, setViewYear] = useState(initialDate.getFullYear());
    const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

    const handleOpen = () => {
        if (disabled) return;
        const base = parseIso(value) || new Date();
        setViewYear(base.getFullYear());
        setViewMonth(base.getMonth());
        setOpen(true);
    };

    const goMonth = (delta) => {
        const next = new Date(viewYear, viewMonth + delta, 1);
        setViewYear(next.getFullYear());
        setViewMonth(next.getMonth());
    };

    const days = useMemo(() => {
        const firstOfMonth = new Date(viewYear, viewMonth, 1);
        const startOffset = (firstOfMonth.getDay() + 6) % 7; // Monday = 0
        const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
        const cells = [];
        for (let i = 0; i < startOffset; i++) cells.push(null);
        for (let day = 1; day <= daysInMonth; day++) {
            const iso = toIso(new Date(viewYear, viewMonth, day));
            const outOfRange = (min && iso < min) || (max && iso > max);
            cells.push({ day, iso, disabled: Boolean(outOfRange) });
        }
        return cells;
    }, [viewYear, viewMonth, min, max]);

    const selectIso = (iso) => {
        onChange(iso);
        setOpen(false);
    };

    const todayDisabled = Boolean((min && todayIso < min) || (max && todayIso > max));

    return (
        <div className="apple-picker-field">
            {label && <span className="apple-picker-label">{label}</span>}
            <button
                type="button"
                className={`apple-picker-trigger ${value ? 'has-value' : ''}`}
                onClick={handleOpen}
                disabled={disabled}
                aria-label={label ? `${label}: ${formatDisplay(value) || placeholder}` : formatDisplay(value) || placeholder}
            >
                <span className="apple-tnum">{formatDisplay(value) || placeholder}</span>
                <Calendar size={16} />
            </button>

            <BottomSheet
                open={open}
                onOpenChange={setOpen}
                title={label ? `Seleccionar ${label.toLowerCase()}` : 'Seleccionar fecha'}
                footer={
                    <>
                        <button type="button" className="apple-button secondary" onClick={() => selectIso('')}>Borrar</button>
                        <button type="button" className="apple-button" disabled={todayDisabled} onClick={() => selectIso(todayIso)}>Hoy</button>
                    </>
                }
            >
                <div className="apple-calendar">
                    <div className="apple-calendar-head">
                        <button type="button" className="apple-icon-button" aria-label="Mes anterior" onClick={() => goMonth(-1)}>
                            <ChevronLeft size={18} />
                        </button>
                        <strong>{MONTHS[viewMonth]} {viewYear}</strong>
                        <button type="button" className="apple-icon-button" aria-label="Mes siguiente" onClick={() => goMonth(1)}>
                            <ChevronRight size={18} />
                        </button>
                    </div>
                    <div className="apple-calendar-weekdays">
                        {WEEKDAYS.map(w => <span key={w}>{w}</span>)}
                    </div>
                    <div className="apple-calendar-grid">
                        {days.map((cell, idx) => cell ? (
                            <button
                                key={cell.iso}
                                type="button"
                                disabled={cell.disabled}
                                className={`apple-calendar-day ${value === cell.iso ? 'is-selected' : ''} ${todayIso === cell.iso ? 'is-today' : ''}`}
                                onClick={() => selectIso(cell.iso)}
                            >
                                {cell.day}
                            </button>
                        ) : <span key={`empty-${idx}`} />)}
                    </div>
                </div>
            </BottomSheet>
        </div>
    );
}
