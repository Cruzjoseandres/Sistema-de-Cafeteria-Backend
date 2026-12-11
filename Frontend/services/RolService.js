

import apiClient from "./apiClient";

const getAllRoles = async () => {
    try {
        const response = await apiClient.get(`/rol`);
        return response.data;
    } catch (error) {
        console.error(error);
        throw error;
    }
}

export { getAllRoles };
