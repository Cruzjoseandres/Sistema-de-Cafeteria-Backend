

import apiClient from "./apiClient";

const getAllProductos = async () => {
    try {
        const response = await apiClient.get(`/producto`);
        return response.data;
    } catch (error) {
        console.error(error);
        throw error;
    }
}

const getProductoById = async (id) => {
    try {
        const response = await apiClient.get(`/producto/${id}`);
        return response.data;
    } catch (error) {
        console.error(error);
        throw error;
    }
}

const createProducto = async (formData) => {
    try {
        const response = await apiClient.post(`/producto`, formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            }
        });
        return response.data;
    } catch (error) {
        console.error(error);
        throw error;
    }
}

const updateProducto = async (id, formData) => {
    try {
        const response = await apiClient.patch(`/producto/${id}`, formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            }
        });
        return response.data;
    } catch (error) {
        console.error(error);
        throw error;
    }
}

const deleteProducto = async (id) => {
    try {
        const response = await apiClient.delete(`/producto/${id}`);
        return response.data;
    } catch (error) {
        console.error(error);
        throw error;
    }
}

const deleteProductoImage = async (id, imageUrl) => {
    try {
        const response = await apiClient.delete(`/producto/${id}/imagen`, {
            data: { imageUrl }
        });
        return response.data;
    } catch (error) {
        console.error(error);
        throw error;
    }
}

export { getAllProductos, getProductoById, createProducto, updateProducto, deleteProducto, deleteProductoImage };
