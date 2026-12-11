const saveAccessToken = (token) => {
    localStorage.setItem("tokenCafeteria", token);
}

const getAccessToken = () => {
    const token = localStorage.getItem("tokenCafeteria");
    return token;
}

const removeAccessToken = () => {
    localStorage.removeItem("tokenCafeteria");
    localStorage.removeItem("userInfo");
}

const decodeToken = (token) => {
    try {
        const base64Url = token.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(atob(base64).split('').map(function (c) {
            return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(''));
        return JSON.parse(jsonPayload);
    } catch (error) {
        console.error("Error decoding token:", error);
        return null;
    }
}

const hasExpired = (payload) =>
    !Number.isFinite(payload?.exp) || payload.exp <= Date.now() / 1000;

const isTokenExpired = (token) => !token || hasExpired(decodeToken(token));

const getUserFromToken = () => {
    const token = getAccessToken();
    const payload = token ? decodeToken(token) : null;
    return hasExpired(payload) ? null : payload;
}

const saveUserInfo = (userInfo) => {
    localStorage.setItem("userInfo", JSON.stringify(userInfo));
}

const getUserInfo = () => {
    const userInfo = localStorage.getItem("userInfo");
    try {
        return userInfo ? JSON.parse(userInfo) : null;
    } catch {
        localStorage.removeItem("userInfo");
        return null;
    }
}

export { saveAccessToken, getAccessToken, removeAccessToken, decodeToken, isTokenExpired, getUserFromToken, saveUserInfo, getUserInfo };
