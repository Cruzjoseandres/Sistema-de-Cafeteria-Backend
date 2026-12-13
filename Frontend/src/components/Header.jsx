import { Link, NavLink, useLocation } from 'react-router-dom';
import { Coffee, Download, UserRound } from 'lucide-react';
import { getUserInfo, isAuthenticated } from '../../utils/TokenUtilities';
import useAuthentication from '../../hooks/useAuthentication';
import { usePWA } from '../hooks/usePWA';
import { useViewMode } from '../hooks/useViewMode';
import { staffLinks } from './staffLinks';

export default function Header({ viewMode }) {
    const { doLogout } = useAuthentication();
    const authenticated = isAuthenticated();
    const user = getUserInfo();
    const { isInstallable, installPWA } = usePWA();
    const localViewMode = useViewMode();
    const { isDesktop, toggleViewMode } = viewMode || localViewMode;
    const { pathname } = useLocation();
    if (/\/mesero\/pedido\//.test(pathname)) return null;
    const home = authenticated ? user?.rol === 'ADMINISTRADOR' ? '/admin' : '/mesero/mesas' : '/menu';
    return <header className="apple-ui apple-topbar">
        <div className="apple-topbar-inner">
            <Link className="apple-brand" to={home}><Coffee size={24} /><span>El Café de la Comadre</span></Link>
            <nav className="apple-desktop-nav" aria-label="Navegación">
                {authenticated ? staffLinks(user?.rol).map(({ to, label }) => <NavLink key={label} to={to} end>{label}</NavLink>) : <Link to="/menu">Menú</Link>}
                {authenticated && user?.rol === 'ADMINISTRADOR' && <Link to="/menu">Menú</Link>}
            </nav>
            <div className="apple-row">
                {isInstallable && <button className="apple-icon-button" onClick={installPWA} aria-label="Instalar aplicación"><Download size={20} /></button>}
                {authenticated ? <details className="apple-session"><summary aria-label="Menú de sesión"><UserRound size={20} /><span>{user?.persona?.nombre || user?.username || 'Usuario'}</span></summary>
                    <div className="apple-session-menu"><strong>{user?.rol}</strong><button onClick={toggleViewMode}>{isDesktop ? 'Cambiar a Vista Móvil' : 'Cambiar a Vista Escritorio'}</button><button className="apple-danger-text" onClick={doLogout}>Cerrar sesión</button></div>
                </details> : pathname !== '/login' && <Link className="apple-button secondary" to="/login">Personal</Link>}
            </div>
        </div>
    </header>;
}
