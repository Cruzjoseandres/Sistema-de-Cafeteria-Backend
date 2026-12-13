export default function Switch({ checked, onChange, label, id, disabled = false }) {
    return <label className="apple-switch-label" htmlFor={id}>
        <button id={id} type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
            className={`apple-switch ${checked ? 'is-on' : ''}`} onClick={() => onChange(!checked)}><span /></button>
        <span>{label}</span>
    </label>;
}
