import CafeSelect from './ui/CafeSelect';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const PaginationBar = ({ page, totalPages, totalItems, startItem, endItem, setPage, pageSize, setPageSize }) => {
    if (totalItems === 0) return null;
    const sizeOptions = [10, 15, 25, 50, 100].map(size => ({ value: size, label: `${size} por página` }));
    return <nav className="apple-ui apple-pagination" aria-label="Paginación">
        <span>Mostrando <strong>{startItem}–{endItem}</strong> de <strong>{totalItems}</strong></span>
        <CafeSelect ariaLabel="Resultados por página" compact value={pageSize} onChange={val => setPageSize(Number(val))} options={sizeOptions} />
        <div className="apple-row"><button className="apple-button secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={15} aria-hidden="true" />Anterior</button>
            <span>Pág. {page} / {totalPages}</span>
            <button className="apple-button secondary" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Siguiente<ChevronRight size={15} aria-hidden="true" /></button></div>
    </nav>;
};
export default PaginationBar;
