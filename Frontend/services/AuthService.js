import apiClient from "./apiClient";

const login = async (loginData) => {
    try {
        const response = await apiClient.post(`/auth/login`, loginData);
        return response.data;
    } catch (error) {
        console.error("Authentication request failed:", error?.response?.status, error?.message);
        throw error;
    }
};

const logout = async () => {
    try {
        const response = await apiClient.post(`/auth/logout`);
        return response.data;
    } catch (error) {
        console.error("Authentication request failed:", error?.response?.status, error?.message);
        throw error;
    }
};

const getProfile = async () => {
    try {
        const response = await apiClient.get(`/auth/profile`);
        return response.data;
    } catch (error) {
        if (error?.response?.status !== 401) {
            console.error("Authentication request failed:", error?.response?.status, error?.message);
        }
        throw error;
    }
};

export { login, logout, getProfile };
