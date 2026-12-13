import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import BottomSheet from './BottomSheet';

export default function CafeSelect({
    label,
    value,
    onChange,
    options = [],
    placeholder = 'Seleccionar…',
    disabled = false,
    name,
    required = false,
    ariaLabel,
    compact = false,
}) {
    const [open, setOpen] = useState(false);
    const stringValue = value === null || value === undefined ? '' : String(value);
    const selected = options.find(opt => String(opt.value) === stringValue);

    const handleSelect = (opt) => {
        if (opt.disabled) return;
        onChange(opt.value);
        setOpen(false);
    };

    return (
        <div className={`apple-picker-field ${compact ? 'is-compact' : ''}`}>
            {label && <span className="apple-picker-label">{label}</span>}
            {name && (
                <input
                    type="text"
                    name={name}
                    value={stringValue}
                    required={required}
                    onChange={() => {}}
                    tabIndex={-1}
                    aria-hidden="true"
                    className="apple-sr-input"
                />
            )}
            <button
                type="button"
                className={`apple-picker-trigger ${selected && stringValue !== '' ? 'has-value' : ''}`}
                onClick={() => !disabled && setOpen(true)}
                disabled={disabled}
                aria-label={ariaLabel || label || placeholder}
                aria-haspopup="listbox"
                aria-expanded={open}
            >
                <span className="apple-picker-text">{selected ? selected.label : placeholder}</span>
                <ChevronDown size={16} />
            </button>

            <BottomSheet
                open={open}
                onOpenChange={setOpen}
                title={label || ariaLabel || 'Seleccionar opción'}
            >
                <div className="apple-select-list" role="listbox" aria-label={label || ariaLabel || 'Opciones'}>
                    {options.map(opt => {
                        const isSelected = String(opt.value) === stringValue;
                        return (
                            <button
                                key={String(opt.value)}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                disabled={opt.disabled}
                                className={`apple-select-option ${isSelected ? 'is-selected' : ''}`}
                                onClick={() => handleSelect(opt)}
                            >
                                <span>{opt.label}</span>
                                {isSelected && <Check size={18} />}
                            </button>
                        );
                    })}
                </div>
            </BottomSheet>
        </div>
    );
}
