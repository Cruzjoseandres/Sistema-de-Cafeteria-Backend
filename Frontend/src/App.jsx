import BottomTabBar from './components/BottomTabBar';
import { PageSkeleton } from './components/ui/Skeleton';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import Header from './components/Header.jsx';
import { StaffRoute, DefaultHomeRedirect } from './components/SessionGate.jsx';
import { useSessionVerification } from './hooks/useSessionVerification.js';
import AdminLayout from './components/AdminLayout/AdminLayout.jsx';
import { getUserInfo } from '../utils/TokenUtilities.js';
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

const App = () => {
  useTheme();
  const { sessionStatus, retrySession } = useSessionVerification();
  // Aplica la clase desktop-forced si el usuario la tenía guardada
  useViewMode();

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
            <Route path="/" element={<DefaultHomeRedirect sessionStatus={sessionStatus} retrySession={retrySession} />} />
            <Route path="/mesero" element={<StaffRoute sessionStatus={sessionStatus} retrySession={retrySession} allowedRoles={['MESERO']}><Navigate to="/mesero/mesas" replace /></StaffRoute>} />

            {/* Rutas de Mesero */}
            <Route
              path="/mesero/mesas"
              element={
                <StaffRoute sessionStatus={sessionStatus} retrySession={retrySession} allowedRoles={['MESERO']}>
                  <MeseroMesas />
                </StaffRoute>
              }
            />
            <Route
              path="/mesero/mis-pedidos"
              element={
                <StaffRoute sessionStatus={sessionStatus} retrySession={retrySession} allowedRoles={['MESERO']}>
                  <MeseroMisPedidos />
                </StaffRoute>
              }
            />
            <Route
              path="/mesero/pedido/:id"
              element={
                <StaffRoute sessionStatus={sessionStatus} retrySession={retrySession} allowedRoles={['MESERO']}>
                  <PedidoView />
                </StaffRoute>
              }
            />
          </Route>

          {/* Rutas de Admin (sin Header normal, usan AdminLayout con Sidebar) */}
          <Route
            path="/admin"
            element={
              <StaffRoute sessionStatus={sessionStatus} retrySession={retrySession} allowedRoles={['ADMINISTRADOR']}>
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
          <Route path="*" element={<DefaultHomeRedirect sessionStatus={sessionStatus} retrySession={retrySession} />} />
        </Routes>
      </Suspense>
    </Router>
  );
};

export default App;
