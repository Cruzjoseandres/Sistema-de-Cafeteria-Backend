import { NavLink, useLocation } from 'react-router-dom';
import { staffLinks } from './staffLinks';
import { getUserInfo, isAuthenticated } from '../../utils/TokenUtilities';


export default function BottomTabBar({ onMore }) {
    const { pathname } = useLocation();
    const user = getUserInfo();
    if (!isAuthenticated() || !['MESERO', 'ADMINISTRADOR'].includes(user?.rol) || pathname === '/login' || /\/pedido\//.test(pathname)) return null;
    return <nav className="apple-bottom-tabs" aria-label="Navegación principal">
        {staffLinks(user.rol).map(({ to, label, icon }) => { const Icon = icon;
            if (label === 'Más' && onMore) return <button key={label} onClick={onMore} aria-label="Más opciones"><Icon size={21} /><span>Más</span></button>;
            return <NavLink key={label} to={to} end={to === '/admin' || label === 'Mesas'} className={({ isActive }) => isActive && label !== '+ Nuevo' ? 'is-active' : ''}><Icon size={21} /><span>{label}</span></NavLink>;
        })}
    </nav>;
}
