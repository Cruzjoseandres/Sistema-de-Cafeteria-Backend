import { NavLink } from 'react-router-dom';
import { Coffee, QrCode, LogOut, Monitor } from 'lucide-react';
import { getUserInfo } from '../../../utils/TokenUtilities';
import useAuthentication from '../../../hooks/useAuthentication';

const links = [
    ['/admin', 'Inicio'], ['/admin/mesas', 'Mesas'], ['/admin/productos', 'Productos'], ['/admin/reportes', 'Reportes'],
    ['/admin/usuarios', 'Usuarios / Personal'], ['/admin/categorias', 'Categorías'], ['/admin/ventas', 'Ventas / Pedidos'],
    ['/admin/actividad-reciente', 'Actividad Reciente'], ['/admin/menu', 'Ver Menú Público'],
];
export default function AdminSidebar({ onOpenQr, isDesktop, onToggleView }) {
    const user = getUserInfo();
    const { doLogout } = useAuthentication();
    return <aside className="apple-admin-sidebar">
        <NavLink className="apple-brand" to="/admin"><Coffee size={26} /><span>El Café de la Comadre<small>ADMINISTRACIÓN</small></span></NavLink>
        <nav aria-label="Administración">{links.map(([to, label]) => <NavLink key={to} to={to} end={to === '/admin'}>{label}</NavLink>)}
            <button onClick={onOpenQr}><QrCode size={18} />Código QR de Cobro</button></nav>
        <footer><strong>{user?.persona ? `${user.persona.nombre} ${user.persona.apellido || ''}` : user?.username || 'Admin'}</strong><small>Administrador</small><button onClick={onToggleView}><Monitor size={18} />{isDesktop ? 'Vista Móvil' : 'Vista Escritorio'}</button><button onClick={doLogout}><LogOut size={18} />Cerrar sesión</button></footer>
    </aside>;
}
