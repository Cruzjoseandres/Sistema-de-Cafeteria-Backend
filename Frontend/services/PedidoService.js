

import apiClient from "./apiClient";

const createPedido = async (data) => {
    try {
        const response = await apiClient.post(`/pedido`, data);
        return response.data;
    } catch (error) {
        console.error(error);
        throw error;
    }
};

const getAllPedidos = async (params = {}) => {
    try {
        const response = await apiClient.get(`/pedido`, { params });
        return response.data;
    } catch (error) {
        console.error(error);
        throw error;
    }
};

const getPedidosByMesa = async (idMesa) => {
    try {
        const response = await apiClient.get(`/pedido/mesa/${idMesa}`);
        return response.data;
    } catch (error) {
        console.error(error);
        throw error;
    }
};

const getActivePedidoByMesa = async (idMesa) => {
    try {
        const response = await apiClient.get(`/pedido/mesa/${idMesa}/activo`);
        return response.data;
    } catch (error) {
        console.error(error);
        throw error;
    }
};

const getPedidoById = async (id) => {
    try {
        const response = await apiClient.get(`/pedido/${id}`);
        return response.data;
    } catch (error) {
        console.error(error);
        throw error;
    }
};

const updatePedido = async (id, data) => {
    try {
        const response = await apiClient.patch(`/pedido/${id}`, data);
        return response.data;
    } catch (error) {
        console.error(error);
        throw error;
    }
};

const deletePedido = async (id, justificativo) => {
    try {
        const response = await apiClient.delete(`/pedido/${id}`, { data: { justificativo } });
        return response.data;
    } catch (error) {
        console.error(error);
        throw error;
    }
};

const getMisPedidos = async () => {
    try {
        const response = await apiClient.get(`/pedido/mis-pedidos`);
        return response.data;
    } catch (error) {
        console.error(error);
        throw error;
    }
};

const generateWhatsAppPdf = async (id) => {
    try {
        const response = await apiClient.post(`/pedido/${id}/whatsapp-pdf`, {});
        return response.data.pdfUrl;
    } catch (error) {
        console.error(error);
        throw error;
    }
};

const syncPedidoDraft = async (id, data, idempotencyKey) => {
    try {
        const config = idempotencyKey ? { headers: { 'X-Idempotency-Key': idempotencyKey } } : undefined;
        const response = await apiClient.post(`/pedido/${id}/sync-draft`, data, config);
        return response.data;
    } catch (error) {
        console.error(error);
        throw error;
    }
};

export { createPedido, getAllPedidos, getPedidosByMesa, getActivePedidoByMesa, getPedidoById, updatePedido, deletePedido, getMisPedidos, generateWhatsAppPdf, syncPedidoDraft };

