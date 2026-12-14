import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { QrCode, LogOut } from 'lucide-react';
import AdminSidebar from '../AdminSidebar/AdminSidebar';
import Header from '../Header';
import BottomTabBar from '../BottomTabBar';
import BottomSheet from '../ui/BottomSheet';
import QrPaymentSheet from '../ui/QrPaymentSheet';
import useAuthentication from '../../../hooks/useAuthentication';
import ThemeToggle from '../ui/ThemeToggle';

export default function AdminLayout() {
    const [moreOpen, setMoreOpen] = useState(false);
    const [qrOpen, setQrOpen] = useState(false);
    const { doLogout } = useAuthentication();
    const { pathname } = useLocation();
    const openQr = () => { setMoreOpen(false); setQrOpen(true); };
    return <div className="apple-ui apple-admin-layout">
        <AdminSidebar onOpenQr={openQr} />
        <div className="apple-admin-main">
            {pathname.includes('/pedido/') && <div className="apple-admin-theme-bar"><ThemeToggle /></div>}
            {!pathname.includes('/pedido/') && <Header />}
            <div className="apple-admin-content"><Outlet context={{ openQr }} /></div>
        </div>
        <BottomTabBar onMore={() => setMoreOpen(true)} />
        <BottomSheet open={moreOpen} onOpenChange={setMoreOpen} title="Más opciones">
            <nav className="apple-more-menu" aria-label="Más opciones de administración">
                <ThemeToggle />
                {[['/admin/usuarios', 'Usuarios / Personal'], ['/admin/categorias', 'Categorías'], ['/admin/ventas', 'Ventas / Pedidos'], ['/admin/actividad-reciente', 'Actividad Reciente'], ['/admin/menu', 'Ver Menú Público']].map(([to, label]) => <Link key={to} to={to} onClick={() => setMoreOpen(false)}>{label}<span>›</span></Link>)}
                <button onClick={openQr}><QrCode size={18} />Código QR de Cobro</button>
                <button className="apple-danger-text" onClick={doLogout}><LogOut size={18} />Cerrar Sesión</button>
            </nav>
        </BottomSheet>
        <QrPaymentSheet open={qrOpen} onOpenChange={setQrOpen} />
    </div>;
}
