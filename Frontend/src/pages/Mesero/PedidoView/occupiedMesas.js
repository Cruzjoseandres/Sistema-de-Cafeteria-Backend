export const computeOccupiedMesas = (pedidosList, currentPedidoId) => {
    const occupied = new Set();
    (pedidosList || []).forEach((p) => {
        const stateName = String(p?.estado?.nombre ?? '').trim().toUpperCase();
        const isActive = [1, 2].includes(Number(p?.estado?.id)) || ['ACTIVO', 'EN PROCESO'].includes(stateName);
        const mesa = p?.mesa;
        if (!isActive || !mesa || p.id === currentPedidoId) return;
        const isParaLlevar = mesa.numero === 0 || mesa.descripcion?.toUpperCase() === 'PARA LLEVAR';
        if (!isParaLlevar && !mesa.es_juntada) {
            occupied.add(mesa.id);
        }
    });
    return occupied;
};
