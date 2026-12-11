import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { lazy, Suspense, useEffect } from 'react';
import Header from './components/Header.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AdminLayout from './components/AdminLayout/AdminLayout.jsx';
import { getAccessToken, isTokenExpired, removeAccessToken } from '../utils/TokenUtilities.js';
import { useViewMode } from './hooks/useViewMode.js';

// Páginas públicas
import FormLogin from './pages/auth/Login/FormLogin.jsx';
import MenuPublico from './pages/Public/MenuPublico/MenuPublico.jsx';
import ProductoDetalle from './pages/Public/MenuPublico/ProductoDetalle/ProductoDetalle.jsx';

import 'bootstrap/dist/css/bootstrap.min.css';
import './styles.css';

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

const PublicLayout = () => (
  <>
    <Header />
    <Outlet />
  </>
);

const App = () => {
  // Aplica la clase desktop-forced si el usuario la tenía guardada
  useViewMode();

  useEffect(() => {
    const checkSession = () => {
      const token = getAccessToken();
      if (token && isTokenExpired(token)) {
        removeAccessToken();
        if (window.location.pathname !== '/login') window.location.href = '/login';
      }
    };

    // Check immediately on mount
    checkSession();

    // Check every minute if the app is left open
    const intervalId = setInterval(checkSession, 60000);
    return () => clearInterval(intervalId);
  }, []);

  return (
    <Router>
      <Suspense fallback={<div className="container py-4" role="status">Cargando...</div>}>
        <Routes>
          {/* Rutas con Header normal */}
          <Route element={<PublicLayout />}>
            <Route path="/login" element={<FormLogin />} />
            <Route path="/menu" element={<MenuPublico />} />
            <Route path="/producto/:id" element={<ProductoDetalle />} />

            {/* Redirect raíz al menú público */}
            <Route path="/" element={<Navigate to="/menu" replace />} />

            {/* Rutas de Mesero */}
            <Route
              path="/mesero/mesas"
              element={
                <ProtectedRoute allowedRoles={['MESERO']}>
                  <MeseroMesas />
                </ProtectedRoute>
              }
            />
            <Route
              path="/mesero/mis-pedidos"
              element={
                <ProtectedRoute allowedRoles={['MESERO']}>
                  <MeseroMisPedidos />
                </ProtectedRoute>
              }
            />
            <Route
              path="/mesero/pedido/:id"
              element={
                <ProtectedRoute allowedRoles={['MESERO']}>
                  <PedidoView />
                </ProtectedRoute>
              }
            />
          </Route>

          {/* Rutas de Admin (sin Header normal, usan AdminLayout con Sidebar) */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['ADMINISTRADOR']}>
                <AdminLayout />
              </ProtectedRoute>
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
          <Route path="*" element={<Navigate to="/menu" replace />} />
        </Routes>
      </Suspense>
    </Router>
  );
};

export default App;
