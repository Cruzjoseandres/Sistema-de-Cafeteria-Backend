import { Drawer } from 'vaul';
import { X } from 'lucide-react';

export default function BottomSheet({ open, onOpenChange, title, children, footer, dismissible = true, className = '' }) {
    return <Drawer.Root open={open} onOpenChange={onOpenChange} dismissible={dismissible} handleOnly={true} repositionInputs={false}>
        <Drawer.Portal>
            <Drawer.Overlay className="apple-sheet-overlay" />
            <Drawer.Content className={`apple-ui apple-sheet ${className}`} aria-describedby={undefined}>
                <Drawer.Handle className="apple-sheet-handle" aria-label="Arrastrar para cerrar" />
                <header className="apple-sheet-header">
                    <Drawer.Title>{title}</Drawer.Title>
                    <button type="button" className="apple-icon-button" aria-label="Cerrar" onClick={() => onOpenChange(false)}><X size={20} /></button>
                </header>
                <div className="apple-sheet-body" data-vaul-no-drag="">{children}</div>
                {footer && <footer className="apple-sheet-footer" data-vaul-no-drag="">{footer}</footer>}
            </Drawer.Content>
        </Drawer.Portal>
    </Drawer.Root>;
}
