import { Navigate } from "react-router-dom";
import { getUserFromToken, getUserInfo, removeAccessToken } from "../../utils/TokenUtilities";

const ProtectedRoute = ({ children, allowedRoles }) => {
    const tokenUser = getUserFromToken();

    if (!tokenUser) {
        removeAccessToken();
        return <Navigate to="/login" replace />;
    }

    const role = tokenUser.rol || getUserInfo()?.rol;
    if (allowedRoles && (!role || !allowedRoles.includes(role))) {
        // Redirigir al dashboard correcto según el rol del usuario
        switch (role) {
            case 'ADMINISTRADOR':
                return <Navigate to="/admin/usuarios" replace />;
            case 'MESERO':
                return <Navigate to="/mesero/mesas" replace />;
            default:
                return <Navigate to="/login" replace />;
        }
    }

    return children;
};

export default ProtectedRoute;
