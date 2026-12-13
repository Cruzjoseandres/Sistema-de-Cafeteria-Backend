import { LayoutGrid } from 'lucide-react';
import { useAdminMesas } from './useAdminMesas';
import PaginationBar from '../../../components/PaginationBar';
import BottomSheet from '../../../components/ui/BottomSheet';
import Switch from '../../../components/ui/Switch';
import { Feedback, PageHeading, EditDelete, LoadingError } from '../../../components/ui/AdminShared';

export default function AdminMesas() {
    const { loading, error, showModal, modalType, formData, isSubmitting, handleOpenModal, handleCloseModal, handleChange, handleSubmit, handleDelete, toast, confirm, hideToast, pagination } = useAdminMesas();
    return <section className="apple-page"><Feedback toast={toast} confirm={confirm} hideToast={hideToast} />
        <PageHeading title="Mesas" subtitle="Un lugar para cada encuentro." action={() => handleOpenModal('crear')} actionLabel="Nueva Mesa" />
        <LoadingError loading={loading} error={error} />
        {!loading && !error && <><div className="apple-admin-tables">{pagination.paginatedData.map(mesa => <article key={mesa.id} className={`apple-card apple-admin-table status-${mesa.estado?.nombre?.toLowerCase() || 'disponible'}`}>
            <LayoutGrid size={28} /><h2>{mesa.es_juntada ? 'Mesa Juntada' : `Mesa ${mesa.numero}`}</h2><span className="apple-badge">{({ DISPONIBLE: 'Disponible', OCUPADA: 'Ocupada', RESERVADA: 'Reservada' })[mesa.estado?.nombre] || mesa.estado?.nombre || 'Disponible'}</span><p>{mesa.capacidad} personas</p>{mesa.descripcion && <p className="apple-muted">{mesa.descripcion}</p>}<EditDelete label={`Mesa ${mesa.numero}`} onEdit={() => handleOpenModal('editar', mesa)} onDelete={() => handleDelete(mesa.id)} />
        </article>)}</div>{!pagination.totalItems && <p className="apple-empty">No hay mesas registradas.</p>}<PaginationBar {...pagination} /></>}
        <BottomSheet open={showModal} onOpenChange={open => !open && handleCloseModal()} title={modalType === 'editar' ? 'Editar Mesa' : 'Nueva Mesa'} footer={<><button className="apple-button secondary" onClick={handleCloseModal}>Cancelar</button><button type="submit" form="mesa-form" className="apple-button" disabled={isSubmitting}>{isSubmitting ? 'Guardando…' : 'Guardar Mesa'}</button></>}>
            <form id="mesa-form" className="apple-stack" onSubmit={handleSubmit}><div className="apple-form-grid"><label>Número de Mesa *<input type="number" name="numero" value={formData.numero} onChange={handleChange} required /></label><label>Capacidad (personas) *<input type="number" name="capacidad" value={formData.capacidad} onChange={handleChange} required /></label></div><label>Descripción<textarea rows={3} name="descripcion" value={formData.descripcion} onChange={handleChange} /></label>
                <Switch id="mesa-juntada" checked={formData.es_juntada} label="Mesa Juntada / Múltiples Pedidos" onChange={checked => handleChange({ target: { name: 'es_juntada', type: 'checkbox', checked } })} />
            </form>
        </BottomSheet>
    </section>;
}
