export const getPendingSinceTimestamp = (pedido) =>
    new Date(pedido.primera_entrega_pendiente_at || pedido.fecha_apertura || pedido.created_at).getTime();

export const comparePendingDeliveryOrders = (a, b) =>
    getPendingSinceTimestamp(a) - getPendingSinceTimestamp(b) || Number(a.id) - Number(b.id);
