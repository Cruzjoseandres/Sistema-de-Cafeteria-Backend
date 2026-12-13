import { useEffect, useRef } from 'react';
import { toast } from 'sonner';

const NotificationToast = ({ show, message, variant, onClose }) => {
    const closeRef = useRef(onClose);
    useEffect(() => { closeRef.current = onClose; }, [onClose]);
    useEffect(() => {
        if (!show || !message) return;
        const type = variant === 'danger' ? 'error' : ['success', 'error', 'warning', 'info'].includes(variant) ? variant : 'info';
        const id = toast[type](message, { duration: 4000, onDismiss: () => closeRef.current?.(), onAutoClose: () => closeRef.current?.() });
        return () => toast.dismiss(id);
    }, [show, message, variant]);
    return null;
};
export default NotificationToast;
