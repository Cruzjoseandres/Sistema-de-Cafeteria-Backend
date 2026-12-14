import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { getMenuPublico, getCategoriasPublicas } from '../../../../services/PublicService';
import ProductPhoto from '../../../components/ui/ProductPhoto';
import { MenuSkeleton } from '../../../components/ui/Skeleton';

const MenuPublico = () => {
    const navigate = useNavigate();
    const [productos, setProductos] = useState([]);
    const [categorias, setCategorias] = useState([]);
    const [categoriaFilter, setCategoriaFilter] = useState('');
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const loadData = useCallback(async () => {
        try {
            setLoading(true);
            const [prodData, catData] = await Promise.all([getMenuPublico(), getCategoriasPublicas()]);
            setProductos(prodData); setCategorias(catData); setError(null);
        } catch (err) {
            console.error('Error al cargar menú:', err); setError('Error al cargar el menú');
        } finally { setLoading(false); }
    }, []);
    useEffect(() => { loadData(); }, [loadData]);
    const filteredProductos = productos.filter(p => (!categoriaFilter || p.categoria?.id === parseInt(categoriaFilter)) && `${p.nombre} ${p.descripcion || ''} ${p.categoria?.nombre || ''}`.toLowerCase().includes(search.toLowerCase()));
    const grouped = filteredProductos.reduce((acc, p) => {
        const key = p.categoria?.nombre || 'Sin categoría';
        (acc[key] ||= []).push(p); return acc;
    }, {});
    const handleProductClick = id => navigate(`${window.location.pathname.startsWith('/admin') ? '/admin' : ''}/producto/${id}`);
    return <main className="apple-ui apple-page apple-menu">
        <div className="apple-page-heading"><p className="apple-eyebrow">HECHO CON CARIÑO, CADA DÍA</p><h1>Nuestro Menú</h1><p className="apple-muted">Tu pausa favorita empieza aquí.</p></div>
        <div className="apple-menu-tools"><label className="apple-search"><Search size={20} /><input type="search" aria-label="Buscar productos" placeholder="¿Qué se te antoja hoy?" value={search} onChange={e => setSearch(e.target.value)} /></label>
            {!loading && <div className="apple-chips" aria-label="Categorías"><button aria-pressed={!categoriaFilter} onClick={() => setCategoriaFilter('')}>Todos</button>{categorias.map(cat => <button key={cat.id} aria-pressed={categoriaFilter === String(cat.id)} onClick={() => setCategoriaFilter(String(cat.id))}>{cat.nombre}</button>)}</div>}
        </div>
        {loading ? <MenuSkeleton /> : error ? <div className="apple-alert danger" role="alert">{error}<button className="apple-button secondary" onClick={loadData}>Reintentar</button></div> : Object.keys(grouped).length === 0 ? <div className="apple-empty">No hay productos disponibles. Prueba otra búsqueda o categoría.</div> : Object.entries(grouped).map(([category, items]) => <section key={category} className="apple-menu-section"><h2>{category}</h2><div className="apple-product-grid">{items.map(product => <button key={product.id} className="apple-product-card" onClick={() => handleProductClick(product.id)}>
            <ProductPhoto src={product.imagePaths?.[0]} name={product.nombre} />
            <span className="apple-product-copy"><strong>{product.nombre}</strong><span className="apple-muted apple-product-description">{product.descripcion}</span><span className="apple-price">Bs. {Number(product.precio).toFixed(2)}</span></span>
            <span className="apple-product-arrow" aria-hidden="true">›</span>
        </button>)}</div></section>)}
    </main>;
};
export default MenuPublico;
