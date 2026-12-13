import BottomSheet from './ui/BottomSheet';

const ConfirmModal = ({ show, message, onConfirm, confirmText = 'Sí, eliminar', confirmVariant = 'danger' }) => (
    <BottomSheet open={show} onOpenChange={open => !open && onConfirm(false)} title="Confirmar acción" footer={<>
        <button className="apple-button secondary" onClick={() => onConfirm(false)}>Cancelar</button>
        <button className={`apple-button ${confirmVariant === 'danger' ? 'danger' : ''}`} onClick={() => onConfirm(true)}>{confirmText}</button>
    </>}><p>{message}</p></BottomSheet>
);
export default ConfirmModal;
