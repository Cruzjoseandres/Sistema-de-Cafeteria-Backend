import BottomTabBar from './components/BottomTabBar';
import { PageSkeleton } from './components/ui/Skeleton';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { lazy, Suspense, useEffect, useState } from 'react';
import Header from './components/Header.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AdminLayout from './components/AdminLayout/AdminLayout.jsx';
import { getUserInfo, removeAccessToken, saveCsrfToken, saveUserInfo } from '../utils/TokenUtilities.js';
import { getProfile } from '../services/AuthService.js';
import { useViewMode } from './hooks/useViewMode.js';
import { useTheme } from './hooks/useTheme.js';

// Páginas públicas
import FormLogin from './pages/auth/Login/FormLogin.jsx';
import MenuPublico from './pages/Public/MenuPublico/MenuPublico.jsx';
import ProductoDetalle from './pages/Public/MenuPublico/ProductoDetalle/ProductoDetalle.jsx';


// Páginas de Admin
const AdminDashboard = lazy(() => import('./pages/Admin/Dashboard/AdminDashboard.jsx'));
const AdminUsuarios = lazy(() => import('./pages/Admin/AdminUsuarios/AdminUsuarios.jsx'));
const AdminProductos = lazy(() => import('./pages/Admin/AdminProductos/AdminProductos.jsx'));
const AdminCategorias = lazy(() => import('./pages/Admin/AdminCategorias/AdminCategorias.jsx'));
const AdminMesas = lazy(() => import('./pages/Admin/AdminMesas/AdminMesas.jsx'));
const AdminVentas = lazy(() => import('./pages/Admin/AdminVentas/AdminVentas.jsx'));
const AdminReportes = lazy(() => import('./pages/Admin/Reportes/AdminReportes.jsx'));
const AdminActividad = lazy(() => import('./pages/Admin/Actividad/AdminActividad.jsx'));

// Páginas de Mesero
const MeseroMesas = lazy(() => import('./pages/Mesero/MeseroMesas/MeseroMesas.jsx'));
const MeseroMisPedidos = lazy(() => import('./pages/Mesero/MeseroMisPedidos/MeseroMisPedidos.jsx'));
const PedidoView = lazy(() => import('./pages/Mesero/PedidoView/PedidoView.jsx'));

const PublicLayout = () => {
  const { pathname } = useLocation();
  if (getUserInfo()?.rol === 'ADMINISTRADOR' && pathname !== '/login') return <AdminLayout />;
  return (
  <>
    <Header />
    <div className="apple-staff-content"><Outlet /></div>
    <BottomTabBar />
  </>
  );
};

const StaffRoute = ({ sessionReady, ...props }) => sessionReady
  ? <ProtectedRoute {...props} />
  : <PageSkeleton />;

const DefaultHomeRedirect = ({ sessionReady }) => {
  if (!sessionReady) return <PageSkeleton />;
  const role = getUserInfo()?.rol;
  const home = role === 'MESERO' ? '/mesero/mesas' : role === 'ADMINISTRADOR' ? '/admin' : '/menu';
  return <Navigate to={home} replace />;
};

const App = () => {
  useTheme();
  const [sessionReady, setSessionReady] = useState(false);
  // Aplica la clase desktop-forced si el usuario la tenía guardada
  useViewMode();

  useEffect(() => {
    let active = true;
    const verifySession = async () => {
      const currentUser = getUserInfo();
      if (window.location.pathname === '/login') {
        if (active) setSessionReady(true);
        return;
      }
      try {
        const profile = await getProfile();
        if (!active) return;
        if (profile?.csrf_token) saveCsrfToken(profile.csrf_token);
        if (profile?.userId && profile?.rol) {
          saveUserInfo({
            id: profile.userId,
            username: profile.username,
            rol: profile.rol,
            persona: currentUser?.persona,
          });
        }
      } catch (error) {
        if (!active) return;
        if (error?.response?.status === 401) {
          removeAccessToken();
          if (window.location.pathname.startsWith('/admin') || window.location.pathname.startsWith('/mesero')) {
            window.location.href = '/login';
          }
        }
      } finally {
        if (active) setSessionReady(true);
      }
    };

    verifySession();
    const intervalId = setInterval(verifySession, 300000);
    return () => {
      active = false;
      clearInterval(intervalId);
    };
  }, []);

  return (
    <Router>
      <Suspense fallback={<PageSkeleton />}>
        <Routes>
          {/* Rutas con Header normal */}
          <Route element={<PublicLayout />}>
            <Route path="/login" element={<FormLogin />} />
            <Route path="/menu" element={<MenuPublico />} />
            <Route path="/producto/:id" element={<ProductoDetalle />} />

            {/* Redirect raíz al menú público */}
            <Route path="/" element={<DefaultHomeRedirect sessionReady={sessionReady} />} />
            <Route path="/mesero" element={<StaffRoute sessionReady={sessionReady} allowedRoles={['MESERO']}><Navigate to="/mesero/mesas" replace /></StaffRoute>} />

            {/* Rutas de Mesero */}
            <Route
              path="/mesero/mesas"
              element={
                <StaffRoute sessionReady={sessionReady} allowedRoles={['MESERO']}>
                  <MeseroMesas />
                </StaffRoute>
              }
            />
            <Route
              path="/mesero/mis-pedidos"
              element={
                <StaffRoute sessionReady={sessionReady} allowedRoles={['MESERO']}>
                  <MeseroMisPedidos />
                </StaffRoute>
              }
            />
            <Route
              path="/mesero/pedido/:id"
              element={
                <StaffRoute sessionReady={sessionReady} allowedRoles={['MESERO']}>
                  <PedidoView />
                </StaffRoute>
              }
            />
          </Route>

          {/* Rutas de Admin (sin Header normal, usan AdminLayout con Sidebar) */}
          <Route
            path="/admin"
            element={
              <StaffRoute sessionReady={sessionReady} allowedRoles={['ADMINISTRADOR']}>
                <AdminLayout />
              </StaffRoute>
            }
          >
            <Route index element={<AdminDashboard />} />
            <Route path="usuarios" element={<AdminUsuarios />} />
            <Route path="productos" element={<AdminProductos />} />
            <Route path="categorias" element={<AdminCategorias />} />
            <Route path="mesas" element={<AdminMesas />} />
            <Route path="ventas" element={<AdminVentas />} />
            <Route path="reportes" element={<AdminReportes />} />
            <Route path="actividad-reciente" element={<AdminActividad />} />
            <Route path="pedido/:id" element={<PedidoView />} />
            <Route path="menu" element={<MenuPublico />} />
            <Route path="producto/:id" element={<ProductoDetalle />} />
          </Route>
          <Route path="*" element={<DefaultHomeRedirect sessionReady={sessionReady} />} />
        </Routes>
      </Suspense>
    </Router>
  );
};

export default App;
