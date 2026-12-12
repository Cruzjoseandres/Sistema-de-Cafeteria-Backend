import { Navigate } from "react-router-dom";
import { getUserInfo, removeAccessToken } from "../../utils/TokenUtilities";

const ProtectedRoute = ({ children, allowedRoles }) => {
    const userInfo = getUserInfo();

    if (!userInfo || !userInfo.rol) {
        removeAccessToken();
        return <Navigate to="/login" replace />;
    }

    if (allowedRoles && !allowedRoles.includes(userInfo.rol)) {
        switch (userInfo.rol) {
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
