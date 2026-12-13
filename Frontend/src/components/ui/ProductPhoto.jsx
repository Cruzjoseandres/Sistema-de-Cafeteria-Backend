import { useState } from 'react';
import { Coffee } from 'lucide-react';

export default function ProductPhoto({ src, name, className = '' }) {
    const [failedSrc, setFailedSrc] = useState(null);
    return src && failedSrc !== src ? <img src={src} alt={name} className={`apple-product-photo ${className}`} loading="lazy" onError={() => setFailedSrc(src)} /> : <span className={`apple-product-photo apple-photo-fallback ${className}`} role="img" aria-label={`${name}: sin imagen`}><Coffee size={28} /></span>;
}
