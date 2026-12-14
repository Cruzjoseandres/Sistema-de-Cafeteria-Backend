import { useState, useEffect } from 'react';
import { getMisPedidos } from '../../../../services/PedidoService';
import { useNavigate } from 'react-router-dom';
import { usePagination } from '../../../hooks/usePagination';

export const useMeseroMisPedidos = () => {
    const [pedidos, setPedidos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [filterStatus, setFilterStatus] = useState('Todos'); // Todos, Activos, Completados
    const [searchTerm, setSearchTerm] = useState('');
    const navigate = useNavigate();

    const fetchMisPedidos = async () => {
        try {
            setLoading(true);
            const data = await getMisPedidos();
            setPedidos(data);
        } catch (err) {
            console.error(err);
            setError('Error al obtener tus pedidos.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchMisPedidos();
    }, []);

    const handleViewPedido = (idPedido) => {
        navigate(`/mesero/pedido/${idPedido}?mode=${filterStatus === 'Por entregar' ? 'deliver' : 'view'}`, { state: { from: '/mesero/mis-pedidos' } });
    };

    const filteredPedidos = pedidos.filter(pedido => {
        // Filtro por Búsqueda (ID o Mesa)
        const query = searchTerm.toLowerCase();
        const matchesSearch = 
            pedido.id?.toString().includes(query) || 
            ((!pedido.mesa || pedido.mesa?.numero === null || pedido.mesa?.numero === undefined)
                ? ('sin mesa'.includes(query) || 'sin'.includes(query))
                : pedido.mesa?.numero?.toString().includes(query) || (pedido.mesa?.es_juntada && 'juntada'.includes(query)));
        
        // Filtro por Estado
        // 3 = Completado / Inactivo en algunos contextos de la UI
        const isCompletado = pedido.estado?.id === 3 || pedido.estado?.nombre === 'INACTIVO' || pedido.estado?.nombre === 'COMPLETADO' || pedido.estado?.nombre === 'PAGADO';
        
        let matchesStatus = true;
        if (filterStatus === 'Activos') matchesStatus = !isCompletado;
        if (filterStatus === 'Por entregar') matchesStatus = !isCompletado && (Number(pedido.items_pendientes_entrega) > 0 || pedido.tiene_entrega_pendiente === true);
        if (filterStatus === 'Completados') matchesStatus = isCompletado;

        return matchesSearch && matchesStatus;
    });

    if (filterStatus === 'Por entregar') {
        filteredPedidos.sort((a, b) =>
            new Date(a.fecha_apertura || a.created_at).getTime() - new Date(b.fecha_apertura || b.created_at).getTime()
            || new Date(a.created_at || a.fecha_apertura).getTime() - new Date(b.created_at || b.fecha_apertura).getTime()
            || Number(a.id) - Number(b.id)
        );
    }

    const pagination = usePagination(filteredPedidos, 10, 'mis-pedidos');

    return {
        pedidos: filteredPedidos,
        allPedidos: pedidos,
        loading,
        error,
        filterStatus,
        setFilterStatus,
        searchTerm,
        setSearchTerm,
        handleViewPedido,
        fetchMisPedidos,
        pagination
    };
};
