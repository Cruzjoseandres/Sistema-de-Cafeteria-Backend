import { useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { ProductDetailSkeleton } from '../../../../components/ui/Skeleton';
import { useProductoDetalle } from './useProductoDetalle';
import ProductPhoto from '../../../../components/ui/ProductPhoto';

const ProductoDetalle = () => {
    const { producto, loading, error, handleBack } = useProductoDetalle();
    const [photo, setPhoto] = useState(0);
    if (loading) return <main className="apple-ui apple-page"><ProductDetailSkeleton /></main>;
    if (error || !producto) return <main className="apple-ui apple-page"><div className="apple-alert danger" role="alert"><h1>No pudimos encontrar el producto</h1><p>{error || 'El producto solicitado no está disponible.'}</p><button className="apple-button apple-back-pill" onClick={handleBack}><ChevronLeft size={18} strokeWidth={2.2} />Volver al menú</button></div></main>;
    const photos = producto.imagePaths || [];
    return <main className="apple-ui apple-page apple-product-detail-page">
        <button className="apple-button secondary apple-back-pill" onClick={handleBack}><ChevronLeft size={18} strokeWidth={2.2} />Volver al menú</button>
        <article className="apple-detail apple-card">
            <div><ProductPhoto src={photos[photo]} name={producto.nombre} className="apple-hero-photo" />
                {photos.length > 1 && <div className="apple-photo-thumbnails" aria-label="Fotos del producto">{photos.map((src, index) => <button key={src} className={photo === index ? 'is-active' : ''} aria-label={`Ver foto ${index + 1}`} aria-pressed={photo === index} onClick={() => setPhoto(index)}><ProductPhoto src={src} name={producto.nombre} /></button>)}</div>}
            </div>
            <div className="apple-detail-copy"><span className="apple-badge">{producto.categoria?.nombre || 'General'}</span><h1>{producto.nombre}</h1><p className="apple-price">Bs. {Number(producto.precio).toFixed(2)}</p><h2>Descripción</h2><p>{producto.descripcion || 'Pregunta por más detalles en caja.'}</p><p className="apple-muted">Hecho con amor para endulzar tu día.</p></div>
        </article>
    </main>;
};
export default ProductoDetalle;
