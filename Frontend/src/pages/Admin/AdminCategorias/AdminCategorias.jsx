import { useAdminCategorias } from './useAdminCategorias';
import PaginationBar from '../../../components/PaginationBar';
import BottomSheet from '../../../components/ui/BottomSheet';
import { Feedback, PageHeading, EditDelete, LoadingError } from '../../../components/ui/AdminShared';

export default function AdminCategorias() {
    const { loading, error, showModal, modalType, formData, validated, isSubmitting, handleOpenModal, handleCloseModal, handleChange, handleSubmit, handleDelete, toast, confirm, hideToast, pagination } = useAdminCategorias();
    return <section className="apple-page"><Feedback toast={toast} confirm={confirm} hideToast={hideToast} />
        <PageHeading title="Categorías" subtitle="Cada sabor en su lugar." action={() => handleOpenModal('crear')} actionLabel="Nueva Categoría" />
        <LoadingError loading={loading} error={error} />
        {!loading && !error && <><div className="apple-admin-grid">{pagination.paginatedData.map(cat => <article className="apple-card apple-list-card" key={cat.id}><h2>{cat.nombre}</h2><EditDelete label={cat.nombre} onEdit={() => handleOpenModal('editar', cat)} onDelete={() => handleDelete(cat.id)} /></article>)}</div>{!pagination.totalItems && <p className="apple-empty">No hay categorías registradas.</p>}<PaginationBar {...pagination} /></>}
        <BottomSheet open={showModal} onOpenChange={open => !open && handleCloseModal()} title={modalType === 'editar' ? 'Editar Categoría' : 'Nueva Categoría'} footer={<><button className="apple-button secondary" onClick={handleCloseModal}>Cancelar</button><button type="submit" form="categoria-form" disabled={isSubmitting} className="apple-button">{isSubmitting ? 'Guardando…' : 'Guardar'}</button></>}>
            <form id="categoria-form" noValidate onSubmit={handleSubmit} className={validated ? 'apple-validated' : ''}><label>Nombre *<input name="nombre" value={formData.nombre} onChange={handleChange} required /></label>{validated && !formData.nombre && <p className="apple-danger-text">El nombre es obligatorio.</p>}</form>
        </BottomSheet>
    </section>;
}
