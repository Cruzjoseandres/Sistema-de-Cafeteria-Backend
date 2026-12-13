import { useEffect, useState } from 'react';
import { getQRUrl, uploadQR } from '../../../services/CuentaService';
import { toast } from 'sonner';
import BottomSheet from './BottomSheet';

export default function QrPaymentSheet({ open, onOpenChange }) {
    const [qrUrl, setQrUrl] = useState(getQRUrl);
    const [uploading, setUploading] = useState(false);
    const [failed, setFailed] = useState(false);
    useEffect(() => { if (open) { setQrUrl(getQRUrl()); setFailed(false); } }, [open]);
    const handleUpload = async event => {
        const file = event.target.files?.[0];
        if (!file || uploading) return;
        const preview = URL.createObjectURL(file);
        setQrUrl(preview); setFailed(false); setUploading(true);
        try {
            await uploadQR(file);
            setQrUrl(getQRUrl());
            toast.success('QR actualizado con éxito');
        } catch (error) {
            setQrUrl(getQRUrl());
            toast.error(error.userMessage || 'Error al actualizar QR');
        } finally { setUploading(false); URL.revokeObjectURL(preview); event.target.value = ''; }
    };
    return <BottomSheet open={open} onOpenChange={value => !uploading && onOpenChange(value)} title="Código QR de Cobro">
        <p className="apple-muted">Comparte este código con tus clientes para recibir pagos.</p>
        {failed ? <p className="apple-empty" role="status">Todavía no hay un código QR disponible.</p> : <img className="apple-qr-preview" src={qrUrl} alt="Código QR de cobro del local" onError={() => setFailed(true)} />}
        <label className="apple-upload-label">Subir o reemplazar QR<input type="file" accept="image/*" disabled={uploading} onChange={handleUpload} /></label>
        {uploading && <p role="status">Subiendo código QR…</p>}
    </BottomSheet>;
}
