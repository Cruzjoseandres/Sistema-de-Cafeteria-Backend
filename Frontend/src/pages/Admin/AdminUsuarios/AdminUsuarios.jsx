import { useState } from 'react';
import { useAdminUsuarios } from './useAdminUsuarios';
import PaginationBar from '../../../components/PaginationBar';
import BottomSheet from '../../../components/ui/BottomSheet';
import CafeSelect from '../../../components/ui/CafeSelect';
import { Feedback, PageHeading, EditDelete, LoadingError } from '../../../components/ui/AdminShared';

export default function AdminUsuarios() {
    const { roles, loading, error, showModal, modalType, formData, validated, usernameError, isSubmitting, handleOpenModal, handleCloseModal, handleChange, handleSubmit, handleDelete, toast, confirm, hideToast, pagination } = useAdminUsuarios();
    const [showPassword, setShowPassword] = useState(false);
    return <section className="apple-page"><Feedback toast={toast} confirm={confirm} hideToast={hideToast} />
        <PageHeading title="Personal" subtitle="El equipo detrás de cada buen café." action={() => { setShowPassword(false); handleOpenModal('crear'); }} actionLabel="Nuevo Personal" />
        <LoadingError loading={loading} error={error} />
        {!loading && !error && <><div className="apple-admin-grid">{pagination.paginatedData.map(usuario => <article className="apple-card apple-list-card" key={usuario.id}>
            <div className="apple-row"><span className="apple-avatar">{usuario.persona?.nombre?.[0] || usuario.username?.[0]}</span><div><h2>{usuario.persona?.nombre || usuario.username} {usuario.persona?.apellido || ''}</h2><p className="apple-muted">@{usuario.username}</p></div></div>
            <div className="apple-row"><span className="apple-badge">{usuario.rol?.nombre === 'ADMINISTRADOR' ? 'Admin' : usuario.rol?.nombre === 'MESERO' ? 'Mesero' : usuario.rol?.nombre || 'Sin rol'}</span><span className={`apple-badge tone-${usuario.estado?.nombre === 'INACTIVO' || usuario.activo === false ? 'danger' : 'success'}`}>{usuario.estado?.nombre === 'INACTIVO' || usuario.activo === false ? 'Inactivo' : 'Activo'}</span></div>
            {usuario.persona?.email && <p className="apple-muted">{usuario.persona.email}</p>}{usuario.persona?.telefono && <p className="apple-muted">{usuario.persona.telefono}</p>}
            <EditDelete label={usuario.username} onEdit={() => { setShowPassword(false); handleOpenModal('editar', usuario); }} onDelete={() => handleDelete(usuario.id)} />
        </article>)}</div>{!pagination.totalItems && <p className="apple-empty">No hay personal registrado.</p>}<PaginationBar {...pagination} /></>}
        <BottomSheet open={showModal} onOpenChange={open => !open && handleCloseModal()} title={modalType === 'editar' ? 'Editar Personal' : 'Crear Personal'} footer={<><button className="apple-button secondary" onClick={handleCloseModal}>Cancelar</button><button type="submit" form="personal-form" className="apple-button" disabled={isSubmitting}>{isSubmitting ? 'Guardando…' : 'Guardar Personal'}</button></>}>
            <form id="personal-form" noValidate onSubmit={handleSubmit} className={`apple-form-grid ${validated ? 'apple-validated' : ''}`}>
                <label>Nombre *<input name="nombre" value={formData.nombre} onChange={handleChange} required /></label>
                <label>Apellido *<input name="apellido" value={formData.apellido} onChange={handleChange} required /></label>
                <label>Correo Electrónico<input type="email" name="email" value={formData.email} onChange={handleChange} /></label>
                <label>Teléfono<input type="tel" name="telefono" value={formData.telefono} onChange={handleChange} /></label>
                <CafeSelect
                    label="Rol *"
                    name="id_rol"
                    required
                    placeholder="Selecciona un rol"
                    value={formData.id_rol}
                    onChange={val => handleChange({ target: { name: 'id_rol', value: val } })}
                    options={[{ value: '', label: 'Selecciona un rol' }, ...roles.map(rol => ({ value: rol.id, label: rol.nombre }))]}
                />
                <label className={usernameError ? 'apple-danger-text' : ''}>USUARIO *<input name="username" value={formData.username} onChange={handleChange} required autoComplete="off" aria-invalid={!!usernameError} aria-describedby={usernameError ? 'username-error' : undefined} />{usernameError && <span id="username-error" role="alert" className="apple-field-error">{usernameError}</span>}</label>
                <label className="apple-form-wide">{modalType === 'editar' ? 'Nueva Contraseña (Opcional)' : 'Contraseña *'}<div className="apple-password-field"><input type={showPassword ? 'text' : 'password'} name="password" value={formData.password} onChange={handleChange} required={modalType === 'crear'} autoComplete="new-password" /><button type="button" className="apple-button secondary" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}>{showPassword ? 'Ocultar' : 'Mostrar'}</button></div></label>
                {validated && <p className="apple-danger-text apple-form-wide" role="status">Revisa los campos obligatorios.</p>}
            </form>
        </BottomSheet>
    </section>;
}
