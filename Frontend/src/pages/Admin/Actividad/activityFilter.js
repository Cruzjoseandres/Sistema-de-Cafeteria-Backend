export function matchesActivityStatus(item, status) {
    if (status === 'Todos') return true;
    const codes = { Completados: 'PAGADO', Pendientes: 'PENDIENTE', Eliminados: 'ELIMINADO' };
    if (item.statusCode) return item.statusCode === codes[status];
    const patterns = {
        Completados: /completado|pagado/i,
        Pendientes: /pendiente|activo|en proceso/i,
        Eliminados: /eliminado/i,
    };
    return patterns[status]?.test(item.status || '') ?? false;
}
