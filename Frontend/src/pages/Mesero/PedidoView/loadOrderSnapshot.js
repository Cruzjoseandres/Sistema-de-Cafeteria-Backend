// Every async boundary checks ownership before requesting or publishing more data.
export async function loadAccountsSnapshot(pedidoId, services, isActive) {
    if (!isActive()) return null;
    const cuentas = await services.getCuentasByPedido(pedidoId);
    if (!isActive()) return null;
    const entries = await Promise.all(cuentas.map(async ({ id }) => {
        const detalles = await services.getDetallesByCuenta(id);
        if (!isActive()) return null;
        return [id, detalles];
    }));
    if (!isActive()) return null;
    return { cuentas, detalles: Object.fromEntries(entries) };
}

export async function loadOrderSnapshot(id, services, isActive) {
    if (!isActive()) return null;
    const [pedido, productos, categorias, mesas, pedidos] = await Promise.all([
        services.getPedidoById(id),
        services.getAllProductos(),
        services.getAllCategorias(),
        services.getAllMesas(),
        services.getAllPedidos({ soloActivos: true }),
    ]);
    if (!isActive()) return null;
    const accounts = await loadAccountsSnapshot(pedido.id, services, isActive);
    if (!isActive() || !accounts) return null;
    return { pedido, productos, categorias, mesas, pedidos, ...accounts };
}
