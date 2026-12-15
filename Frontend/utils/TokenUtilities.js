// La sesión JWT vive exclusivamente en una cookie HttpOnly manejada por el servidor.
// Nunca se almacena el JWT en localStorage ni sessionStorage.
let memoryCsrfToken = null;
let sessionEpoch = 0;
const sessionListeners = new Set();

const getSessionEpoch = () => sessionEpoch;
const bumpSessionEpoch = () => {
    ++sessionEpoch;
    sessionListeners.forEach(listener => listener());
    return sessionEpoch;
};
const subscribeSessionEpoch = (listener) => {
    sessionListeners.add(listener);
    return () => sessionListeners.delete(listener);
};

// Limpiar cualquier token heredado en localStorage de versiones anteriores
try {
    if (typeof localStorage !== 'undefined') {
        localStorage.removeItem("tokenCafeteria");
        localStorage.removeItem("userInfo");
    }
} catch {
    // Ignorar en entornos sin storage
}

const readCookie = (name) => {
    if (typeof document === 'undefined') return null;
    const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
    return match ? decodeURIComponent(match[1]) : null;
};

const saveCsrfToken = (token) => {
    memoryCsrfToken = token || null;
};

const getCsrfToken = () => {
    return memoryCsrfToken || readCookie('cafeteria_csrf');
};

const saveUserInfo = (userInfo) => {
    try {
        if (userInfo) {
            sessionStorage.setItem("userInfo", JSON.stringify(userInfo));
        } else {
            sessionStorage.removeItem("userInfo");
        }
    } catch {
        // Ignorar si sessionStorage no está disponible
    }
};

const getUserInfo = () => {
    try {
        const raw = sessionStorage.getItem("userInfo");
        return raw ? JSON.parse(raw) : null;
    } catch {
        try {
            sessionStorage.removeItem("userInfo");
        } catch {
            // Ignorar
        }
        return null;
    }
};

const removeAccessToken = () => {
    memoryCsrfToken = null;
    try {
        sessionStorage.removeItem("userInfo");
        localStorage.removeItem("tokenCafeteria");
        localStorage.removeItem("userInfo");
    } catch {
        // Ignorar
    }
};

const getUserFromToken = () => {
    const info = getUserInfo();
    if (!info || !info.rol) return null;
    return { sub: info.id, username: info.username, rol: info.rol };
};

const isAuthenticated = () => Boolean(getUserInfo()?.rol);

export {
    getSessionEpoch,
    bumpSessionEpoch,
    subscribeSessionEpoch,
    saveCsrfToken,
    getCsrfToken,
    removeAccessToken,
    getUserFromToken,
    saveUserInfo,
    getUserInfo,
    isAuthenticated,
};
