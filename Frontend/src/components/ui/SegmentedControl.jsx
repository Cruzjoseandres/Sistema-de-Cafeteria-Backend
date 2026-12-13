export default function SegmentedControl({ value, onChange, options, label = 'Vista' }) {
    return <div className="apple-segmented" role="tablist" aria-label={label}>
        {options.map((option, index) => {
            const item = typeof option === 'string' ? { value: option, label: option } : option;
            return <button type="button" role="tab" key={item.value} aria-selected={value === item.value}
                tabIndex={value === item.value ? 0 : -1} onClick={() => onChange(item.value)}
                onKeyDown={event => {
                    const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
                    const next = direction ? (index + direction + options.length) % options.length : event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : null;
                    if (next === null) return;
                    event.preventDefault();
                    const target = options[next];
                    onChange(typeof target === 'string' ? target : target.value);
                    event.currentTarget.parentElement.children[next].focus();
                }}>{item.label}</button>;
        })}
    </div>;
}
