import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, X, ZoomIn } from 'lucide-react';
import { getMenuPublico } from '../../../../../services/PublicService';
import { ProductDetailSkeleton } from '../../../../components/ui/Skeleton';
import { useProductoDetalle } from './useProductoDetalle';
import ProductPhoto from '../../../../components/ui/ProductPhoto';

function ProductGallery({ photos, name }) {
    const [photo, setPhoto] = useState(0);
    const dialog = useRef(null);
    const move = direction => setPhoto(current => (current + direction + photos.length) % photos.length);
    useEffect(() => {
        const modal = dialog.current;
        const unlock = () => { document.body.style.overflow = previousOverflow; };
        const previousOverflow = document.body.style.overflow;
        modal.addEventListener('close', unlock);
        return () => { modal.removeEventListener('close', unlock); unlock(); };
    }, []);
    return <div className="apple-showcase-gallery">
        <button type="button" className="apple-gallery-hero" disabled={!photos.length} aria-label={`Ampliar foto de ${name}`} onClick={() => { dialog.current.showModal(); document.body.style.overflow = 'hidden'; }}>
            <ProductPhoto src={photos[photo]} name={name} className="apple-hero-photo" />
            {!!photos.length && <span className="apple-gallery-zoom" aria-hidden="true"><ZoomIn size={18} /></span>}
        </button>
        {photos.length > 1 && <div className="apple-gallery-dots" role="group" aria-label="Fotos del producto">{photos.map((src, index) => <button type="button" key={`${src}-${index}`} className={photo === index ? 'is-active' : ''} aria-label={`Ver foto ${index + 1} de ${photos.length}`} aria-pressed={photo === index} onClick={() => setPhoto(index)}><span /></button>)}</div>}
        <dialog ref={dialog} className="apple-photo-lightbox" aria-label={`Fotos de ${name}`} onClick={event => { if (event.target === event.currentTarget) dialog.current.close(); }} onKeyDown={event => { if (photos.length > 1 && ['ArrowLeft', 'ArrowRight'].includes(event.key)) { event.preventDefault(); move(event.key === 'ArrowLeft' ? -1 : 1); } }}>
            <button type="button" className="apple-lightbox-close" aria-label="Cerrar fotos" autoFocus onClick={() => dialog.current.close()}><X size={24} /></button>
            {photos.length > 1 && <button type="button" className="apple-lightbox-prev" aria-label="Foto anterior" onClick={() => move(-1)}><ChevronLeft size={28} /></button>}
            <ProductPhoto src={photos[photo]} name={`${name}, foto ${photo + 1}`} className="apple-lightbox-image" />
            {photos.length > 1 && <><button type="button" className="apple-lightbox-next" aria-label="Foto siguiente" onClick={() => move(1)}><ChevronRight size={28} /></button><p className="apple-lightbox-count" aria-live="polite">{photo + 1} / {photos.length}</p></>}
        </dialog>
    </div>;
}

function RelatedProducts({ producto }) {
    const [products, setProducts] = useState([]);
    const { pathname } = useLocation();
    const basePath = pathname.startsWith('/admin') ? '/admin' : '';
    useEffect(() => {
        let cancelled = false;
        getMenuPublico().then(data => {
            if (!cancelled) setProducts(data.filter(item => item.disponible !== false && String(item.id) !== String(producto.id) && item.categoria?.id != null && String(item.categoria.id) === String(producto.categoria?.id)).slice(0, 4));
        }).catch(() => { /* Optional recommendations must not block the product detail. */ });
        return () => { cancelled = true; };
    }, [producto.id, producto.categoria?.id]);
    if (!products.length) return null;
    return <section className="apple-related-products" aria-labelledby="related-products-title"><h2 id="related-products-title">Más en {producto.categoria?.nombre || 'General'}</h2><div className="apple-related-grid">{products.map(item => <Link className="apple-related-card" to={`${basePath}/producto/${item.id}`} key={item.id} onClick={() => window.scrollTo({ top: 0, behavior: 'instant' })}><ProductPhoto src={item.imagePaths?.[0]} name={item.nombre} /><div><h3>{item.nombre}</h3><span className="apple-price">Bs. {Number(item.precio).toFixed(2)}</span></div><ChevronRight size={18} aria-hidden="true" /></Link>)}</div></section>;
}

function ProductDetailView() {
    const { producto, loading, error, handleBack } = useProductoDetalle();
    if (loading) return <main className="apple-ui apple-page"><ProductDetailSkeleton /></main>;
    if (error || !producto) return <main className="apple-ui apple-page"><div className="apple-alert danger" role="alert"><h1>No pudimos encontrar el producto</h1><p>{error || 'El producto solicitado no está disponible.'}</p><button className="apple-button apple-back-pill" onClick={handleBack}><ChevronLeft size={18} strokeWidth={2.2} />Volver al menú</button></div></main>;
    const photos = producto.imagePaths || [];
    return <main className="apple-ui apple-page apple-product-detail-page">
        <button className="apple-button secondary apple-back-pill" onClick={handleBack}><ChevronLeft size={18} strokeWidth={2.2} />Volver al menú</button>
        <article className="apple-detail apple-card">
            <ProductGallery key={producto.id} photos={photos} name={producto.nombre} />
            <div className="apple-detail-copy"><div className="apple-detail-badges"><span className="apple-badge">{producto.categoria?.nombre || 'General'}</span><span className={`apple-availability ${producto.disponible === false ? 'is-unavailable' : ''}`}>{producto.disponible === false ? 'Agotado' : 'Disponible hoy'}</span></div><h1>{producto.nombre}</h1><p className="apple-price">Bs. {Number(producto.precio).toFixed(2)}</p><h2>Descripción</h2><p>{producto.descripcion || 'Pregunta por más detalles en caja.'}</p><p className="apple-muted">Hecho con amor para endulzar tu día.</p></div>
        </article>
        <RelatedProducts key={producto.id} producto={producto} />
    </main>;
}

const ProductoDetalle = () => {
    const { id } = useParams();
    return <ProductDetailView key={id} />;
};
export default ProductoDetalle;
