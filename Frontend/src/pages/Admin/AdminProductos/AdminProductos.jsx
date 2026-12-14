import { useAdminProductos } from './useAdminProductos';
import { ChevronLeft } from 'lucide-react';
import { ListCardsSkeleton } from '../../../components/ui/Skeleton';
import PaginationBar from '../../../components/PaginationBar';
import Switch from '../../../components/ui/Switch';
import CafeSelect from '../../../components/ui/CafeSelect';
import SegmentedControl from '../../../components/ui/SegmentedControl';
import ProductPhoto from '../../../components/ui/ProductPhoto';
import { Feedback, PageHeading, SearchField, EditDelete, LoadingError } from '../../../components/ui/AdminShared';

export default function AdminProductos() {
    const { categorias, loading, error, showModal, modalType, formData, validated, isSubmitting,
        handleOpenModal, handleCloseModal, handleChange, handleSubmit, handleDelete, handleToggleDisponible,
        toast, confirm, hideToast, existingImages, newImagePreviews, handleAddImages, handleRemoveExistingImage, handleRemoveNewImage,
        busqueda, setBusqueda, filtroCategoria, setFiltroCategoria, filtroDisponible, setFiltroDisponible, pagination } = useAdminProductos();
    const previews = [...existingImages.map((src, index) => ({ src, index, existing: true })), ...newImagePreviews.map((src, index) => ({ src, index, existing: false }))];
    return <section className="apple-page">
        <Feedback toast={toast} confirm={confirm} hideToast={hideToast} />
        {showModal ? <>
            <button className="apple-button secondary apple-back-pill" onClick={handleCloseModal}><ChevronLeft size={18} strokeWidth={2.2} />Volver a productos</button>
            <PageHeading title={modalType === 'editar' ? 'Editar Producto' : 'Nuevo Producto'} subtitle="Los detalles hacen la diferencia." />
            <form noValidate onSubmit={handleSubmit} className={`apple-card apple-editor ${validated ? 'apple-validated' : ''}`}>
                <div className="apple-form-grid">
                    <label>Nombre *<input name="nombre" value={formData.nombre} onChange={handleChange} required /></label>
                    <label>Precio (Bs.) *<input type="number" step="0.01" name="precio" value={formData.precio} onChange={handleChange} required /></label>
                    <label className="apple-form-wide">Descripción<textarea rows={4} name="descripcion" value={formData.descripcion || ''} onChange={handleChange} /></label>
                    <CafeSelect
                        label="Categoría *"
                        name="id_categoria"
                        required
                        placeholder="Selecciona una categoría"
                        value={formData.id_categoria}
                        onChange={val => handleChange({ target: { name: 'id_categoria', value: val } })}
                        options={[{ value: '', label: 'Selecciona una categoría' }, ...categorias.map(cat => ({ value: cat.id, label: cat.nombre }))]}
                    />
                    <Switch id="producto-disponible" label={formData.disponible ? 'Disponible' : 'Agotado'} checked={formData.disponible} onChange={checked => handleChange({ target: { name: 'disponible', type: 'checkbox', checked } })} />
                </div>
                <label className="apple-upload-label">Imágenes del producto<input type="file" accept="image/*" multiple onChange={handleAddImages} /></label>
                <div className="apple-image-gallery">{previews.map((image, index) => <div className="apple-image-entry" key={image.src}>
                    <ProductPhoto src={image.src} name={`Imagen ${index + 1}`} /><div><strong>Imagen {index + 1}</strong>{index === 0 && <span className="apple-badge">Imagen Principal</span>}</div>
                    <button type="button" className="apple-icon-button apple-danger-text" aria-label={`Eliminar imagen ${index + 1}`} onClick={() => image.existing ? handleRemoveExistingImage(image.index) : handleRemoveNewImage(image.index)}>×</button>
                </div>)}</div>
                {validated && <p className="apple-danger-text" role="status">Revisa los campos obligatorios antes de guardar.</p>}
                <div className="apple-form-actions"><button type="button" className="apple-button secondary" onClick={handleCloseModal}>Cancelar</button><button className="apple-button" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Guardando…' : 'Guardar Producto'}</button></div>
            </form>
        </> : <>
            <PageHeading title="Productos" subtitle="Tu menú, siempre al día." action={() => handleOpenModal('crear')} actionLabel="Nuevo" />
            <div className="apple-order-filters"><SearchField value={busqueda} onChange={setBusqueda} placeholder="Buscar productos…" /><SegmentedControl value={filtroDisponible} onChange={setFiltroDisponible} label="Disponibilidad" options={[{ value: '', label: 'Todos' }, { value: 'true', label: 'Disponibles' }, { value: 'false', label: 'Agotados' }]} /></div>
            <div className="apple-chips"><button aria-pressed={!filtroCategoria} onClick={() => setFiltroCategoria('')}>Todos</button>{categorias.map(cat => <button key={cat.id} aria-pressed={filtroCategoria === String(cat.id)} onClick={() => setFiltroCategoria(String(cat.id))}>{cat.nombre}</button>)}</div>
            <LoadingError loading={loading} error={error} skeleton={<ListCardsSkeleton withThumb />} />
            {!loading && !error && <><div className="apple-admin-grid">{pagination.paginatedData.map(producto => <article className="apple-card apple-admin-product" key={producto.id}>
                <div className="apple-row"><ProductPhoto src={producto.imagePaths?.[0]} name={producto.nombre} /><div className="apple-grow"><h2>{producto.nombre}</h2><p className="apple-muted">{producto.categoria?.nombre || 'Sin categoría'}</p><strong className="apple-price">Bs. {Number(producto.precio).toFixed(2)}</strong></div></div>
                <Switch id={`disponible-${producto.id}`} label={producto.disponible ? 'Disponible' : 'Agotado'} checked={producto.disponible} onChange={() => handleToggleDisponible(producto)} />
                <EditDelete label={producto.nombre} onEdit={() => handleOpenModal('editar', producto)} onDelete={() => handleDelete(producto.id)} />
            </article>)}</div>{!pagination.totalItems && <p className="apple-empty">No hay productos con estos filtros.</p>}<PaginationBar {...pagination} /></>}
        </>}
    </section>;
}
