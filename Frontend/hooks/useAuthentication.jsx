import { useNavigate } from "react-router-dom";
import {
  isAuthenticated,
  removeAccessToken,
  saveCsrfToken,
  saveUserInfo,
  getUserInfo,
} from "../utils/TokenUtilities";
import { useEffect, useState } from "react";
import { login, logout, getProfile } from "../services/AuthService";

const useAuthentication = () => {
  const navigate = useNavigate();
  const [userInfo, setUserInfo] = useState(getUserInfo());
  const [isLoading, setIsLoading] = useState(true);

  const validateLogin = () => isAuthenticated();

  const fetchUserInfo = async () => {
    try {
      const userData = await getProfile();
      if (userData?.csrf_token) {
        saveCsrfToken(userData.csrf_token);
      }
      const existing = getUserInfo();
      const userObj = {
        id: userData.userId,
        username: userData.username,
        rol: userData.rol,
        persona: existing?.persona,
      };
      saveUserInfo(userObj);
      setUserInfo(userObj);
      return userObj;
    } catch (error) {
      console.error("Error fetching user info:", error?.response?.status, error?.message);
      removeAccessToken();
      setUserInfo(null);
      return null;
    }
  };

  const doLogin = async (loginData) => {
    try {
      const response = await login(loginData);
      if (response?.csrf_token) {
        saveCsrfToken(response.csrf_token);
      }

      const userObj = {
        id: response.usuario.id,
        username: response.usuario.username,
        rol: response.usuario.rol,
        persona: response.usuario.persona,
      };
      saveUserInfo(userObj);
      setUserInfo(userObj);

      switch (userObj.rol) {
        case 'ADMINISTRADOR':
          navigate("/admin");
          break;
        case 'MESERO':
          navigate("/mesero/mesas");
          break;
        default:
          navigate("/login");
          break;
      }
      return true;
    } catch (error) {
      console.error("Error al iniciar sesión:", error?.response?.status, error?.message);
      return false;
    }
  };

  const doLogout = async () => {
    try {
      await logout();
    } catch {
      // Continuar limpiando el estado local aunque la red falle
    }
    removeAccessToken();
    setUserInfo(null);
    navigate("/login");
  };

  useEffect(() => {
    const initAuth = async () => {
      if (validateLogin() && !userInfo) {
        await fetchUserInfo();
      }
      setIsLoading(false);
    };
    initAuth();
    // eslint-disable-next-line
  }, []);

  return {
    doLogin,
    doLogout,
    validateLogin,
    fetchUserInfo,
    userInfo,
    isLoading,
  };
};

export default useAuthentication;
