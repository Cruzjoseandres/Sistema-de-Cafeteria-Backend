import { Link, NavLink, useLocation } from 'react-router-dom';
import { createElement } from 'react';
import { Coffee, Download, LogIn, LogOut, UserRound, UtensilsCrossed } from 'lucide-react';
import { getUserInfo, isAuthenticated } from '../../utils/TokenUtilities';
import useAuthentication from '../../hooks/useAuthentication';
import { usePWA } from '../hooks/usePWA';
import { staffLinks } from './staffLinks';
import ThemeToggle from './ui/ThemeToggle';

export default function Header() {
    const { doLogout } = useAuthentication();
    const authenticated = isAuthenticated();
    const user = getUserInfo();
    const { isInstallable, installPWA } = usePWA();
    const { pathname } = useLocation();
    const links = staffLinks(user?.rol);
    const primaryAction = links.find(link => link.primary);
    if (/\/mesero\/pedido\//.test(pathname)) return null;
    const home = authenticated ? user?.rol === 'ADMINISTRADOR' ? '/admin' : '/mesero/mesas' : '/menu';
    return <header className="apple-ui apple-topbar">
        <div className="apple-topbar-inner">
            <Link className="apple-brand" to={home}><Coffee size={22} /><span>El Café de la Comadre</span></Link>
            {authenticated && <nav className="apple-desktop-nav" aria-label="Navegación">
                <div className="apple-desktop-nav-track">
                    {links.filter(link => !link.primary).map(({ to, label, icon }) => <NavLink key={label} to={to} end>{createElement(icon, { size: 15, 'aria-hidden': true })}{label}</NavLink>)}
                    {user?.rol === 'ADMINISTRADOR' && <NavLink to="/menu"><UtensilsCrossed size={15} aria-hidden="true" />Menú</NavLink>}
                </div>
                {primaryAction && <Link className="apple-desktop-nav-primary" to={primaryAction.to}><primaryAction.icon size={16} aria-hidden="true" />Nuevo</Link>}
            </nav>}
            <div className="apple-row">
                <ThemeToggle />
                {isInstallable && <button className="apple-install-pill" onClick={installPWA} aria-label="Instalar aplicación"><Download size={15} /><span>Instalar</span></button>}
                {authenticated ? <details className="apple-session"><summary aria-label="Menú de sesión"><UserRound size={18} /><span>{user?.persona?.nombre || user?.username || 'Usuario'}</span></summary>
                    <div className="apple-session-menu"><button className="apple-danger-text" onClick={doLogout}><LogOut size={16} />Cerrar sesión</button></div>
                </details> : pathname !== '/login' && <Link className="apple-login-pill" to="/login"><LogIn size={15} /><span>Iniciar sesión</span></Link>}
            </div>
        </div>
    </header>;
}
