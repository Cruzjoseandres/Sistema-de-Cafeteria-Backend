/* eslint no-unused-vars: ["error", { "varsIgnorePattern": "^[A-Z_]", "argsIgnorePattern": "^_" }] */
import { Children, createContext, useContext, useId } from 'react';
import BottomSheet from './BottomSheet';
import Switch from './Switch';

// Semantic café controls keep existing POS event handlers and form contracts intact.
const classes = (...values) => values.filter(Boolean).join(' ');
export function Container({ children, className, fluid: _fluid, ...props }) { return <main {...props} className={classes('apple-ui apple-page', className)}>{children}</main>; }
export function Row({ children, className, ...props }) { return <div {...props} className={classes('apple-grid-row', className)}>{children}</div>; }
export function Col({ children, className, xs, sm, md, lg, xl, ...props }) {
    const columns = Object.fromEntries(Object.entries({ xs, sm, md, lg, xl }).filter(([, value]) => value != null).map(([key, value]) => [`--span-${key}`, Number.isFinite(Number(value)) && value !== true ? Number(value) : 6]));
    return <div {...props} style={{ ...columns, ...props.style }} className={classes('apple-grid-col', className)}>{children}</div>;
}
export function Button({ children, className, variant = 'primary', size: _size, ...props }) {
    return <button type="button" {...props} className={classes('apple-button', `tone-${variant}`, className)}>{children}</button>;
}
export function Badge({ children, className, bg = 'secondary', text: _text, ...props }) { return <span {...props} className={classes('apple-badge', `tone-${bg}`, className)}>{children}</span>; }
export function Alert({ children, variant = 'info', className, ...props }) { return <div role="alert" {...props} className={classes('apple-alert', variant, className)}>{children}</div>; }
export function Spinner({ className, animation: _animation, variant: _variant, size: _size, ...props }) { return <span {...props} className={classes('apple-spinner', className)} role="status" aria-label="Cargando" />; }
export function Card({ children, className, onClick, ...props }) { return <section {...props} className={classes('apple-card', className)} onClick={onClick} tabIndex={onClick ? 0 : undefined} onKeyDown={onClick ? event => { if (event.target === event.currentTarget && ['Enter', ' '].includes(event.key)) { event.preventDefault(); onClick(event); } } : undefined}>{children}</section>; }
Card.Body = function CardBody({ children, className, ...props }) { return <div {...props} className={classes('apple-card-body', className)}>{children}</div>; };
Card.Footer = function CardFooter({ children, className, ...props }) { return <footer {...props} className={classes('apple-card-footer', className)}>{children}</footer>; };

export function Modal({ show, onHide, children, backdrop, size, contentClassName, centered: _centered, fullscreen: _fullscreen, dialogClassName: _dialogClassName }) {
    const parts = Children.toArray(children);
    const header = parts.find(child => child.type === Modal.Header);
    const title = Children.toArray(header?.props.children).find(child => child.type === Modal.Title);
    const footer = parts.find(child => child.type === Modal.Footer);
    return <BottomSheet open={show} onOpenChange={open => !open && onHide?.()} title={title?.props.children || 'Detalles'}
        dismissible={backdrop !== 'static'} className={classes(size === 'xl' && 'apple-sheet-wide', contentClassName)} footer={footer?.props.children}>
        {parts.filter(child => child.type !== Modal.Header && child.type !== Modal.Footer)}
    </BottomSheet>;
}
Modal.Header = function ModalHeader({ children }) { return <>{children}</>; };
Modal.Title = function ModalTitle({ children }) { return <>{children}</>; };
Modal.Body = function ModalBody({ children, className }) { return <div className={classes('apple-modal-body', className)}>{children}</div>; };
Modal.Footer = function ModalFooter({ children }) { return <>{children}</>; };

const FieldContext = createContext(undefined);
export function Form({ children, ...props }) { return <form {...props}>{children}</form>; }
Form.Group = function FormGroup({ children, className, controlId, ...props }) {
    const id = useId();
    return <FieldContext.Provider value={controlId || id}><div {...props} className={classes('apple-field', className)}>{children}</div></FieldContext.Provider>;
};
Form.Label = function FormLabel(props) { const id = useContext(FieldContext); return <label htmlFor={id} {...props} />; };
Form.Control = function FormControl({ as: element = 'input', size: _size, className, ...props }) { const id = useContext(FieldContext); const Tag = element; return <Tag id={id} {...props} className={classes('apple-input', className)} />; };
Form.Select = function FormSelect({ size: _size, className, ...props }) { const id = useContext(FieldContext); return <select id={id} {...props} className={classes('apple-input', className)} />; };
Form.Text = function FormText(props) { return <small {...props} />; };
Form.Check = function FormCheck({ type, label, id, checked, onChange, className, ...props }) {
    const generatedId = useId();
    if (type === 'switch') return <Switch id={id || generatedId} label={label} checked={checked} onChange={value => onChange?.({ target: { checked: value } })} disabled={props.disabled} />;
    return <label className={classes('apple-check', className)}><input {...props} id={id || generatedId} type={type || 'checkbox'} checked={checked} onChange={onChange} aria-label={label || 'Seleccionar producto'} />{label}</label>;
};
export function InputGroup({ children, className, size: _size, ...props }) { return <div {...props} className={classes('apple-input-group', className)}>{children}</div>; }
InputGroup.Text = function InputGroupText(props) { return <span {...props} />; };
export function Table({ children, responsive, striped: _striped, bordered: _bordered, hover: _hover, size: _size, className, ...props }) {
    const table = <table {...props} className={classes('apple-table', className)}>{children}</table>;
    return responsive ? <div className="apple-table-scroll">{table}</div> : table;
}
export function Accordion({ children, className, defaultActiveKey: _defaultActiveKey, alwaysOpen: _alwaysOpen }) { return <div className={className}>{children}</div>; }
Accordion.Item = function AccordionItem({ children, className, eventKey: _eventKey }) { return <details open className={classes('apple-account', className)}>{children}</details>; };
Accordion.Header = function AccordionHeader({ children }) { return <summary className="apple-account-heading">{children}</summary>; };
Accordion.Body = function AccordionBody({ children, className }) { return <div className={className}>{children}</div>; };
export function Dropdown({ children, className, ...props }) { return <details {...props} className={classes('apple-dropdown', className)}>{children}</details>; }
Dropdown.Toggle = function DropdownToggle({ children, variant: _variant, size: _size, className, ...props }) { return <summary {...props} className={classes('apple-button secondary', className)}>{children}</summary>; };
Dropdown.Menu = function DropdownMenu({ children, className, ...props }) { return <div {...props} className={classes('apple-dropdown-menu', className)}>{children}</div>; };
Dropdown.Item = function DropdownItem({ children, onClick, className, ...props }) { return <button type="button" {...props} className={classes('apple-dropdown-item', className)} onClick={event => { onClick?.(event); event.currentTarget.closest('details').open = false; }}>{children}</button>; };
Dropdown.Header = function DropdownHeader(props) { return <h3 {...props} />; };
Dropdown.Divider = function DropdownDivider() { return <hr />; };
