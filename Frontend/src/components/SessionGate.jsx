import { Navigate } from 'react-router-dom';
import { PageSkeleton } from './ui/Skeleton';
import ProtectedRoute from './ProtectedRoute.jsx';
import { getUserInfo } from '../../utils/TokenUtilities.js';

const SessionUnavailable = ({ retrySession }) => (
    <main className="apple-ui apple-page">
        <section className="apple-card apple-empty" role="status" aria-labelledby="session-unavailable-title">
            <h1 id="session-unavailable-title">Servicio temporalmente no disponible</h1>
            <p>No pudimos verificar tu sesión. Intenta nuevamente en unos momentos.</p>
            <button type="button" className="apple-button" onClick={retrySession}>Reintentar</button>
        </section>
    </main>
);

export const StaffRoute = ({ sessionStatus, retrySession, ...props }) => {
    if (sessionStatus === 'loading') return <PageSkeleton />;
    if (sessionStatus === 'unavailable') return <SessionUnavailable retrySession={retrySession} />;
    return <ProtectedRoute {...props} />;
};

export const DefaultHomeRedirect = ({ sessionStatus, retrySession }) => {
    if (sessionStatus === 'loading') return <PageSkeleton />;
    if (sessionStatus === 'unavailable') return <SessionUnavailable retrySession={retrySession} />;
    const role = getUserInfo()?.rol;
    const home = role === 'MESERO' ? '/mesero/mesas' : role === 'ADMINISTRADOR' ? '/admin' : '/menu';
    return <Navigate to={home} replace />;
};
