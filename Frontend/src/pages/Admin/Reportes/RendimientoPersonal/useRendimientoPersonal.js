import { useState, useEffect, useCallback } from 'react';
import { useLatestRequest } from '../useLatestRequest';
import { getRendimientoPersonal, getPedidosMeseroRendimiento } from '../../../../../services/ReporteService';

export const useRendimientoPersonal = () => {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [startDateFilter, setStartDateFilter] = useState('');
    const [endDateFilter, setEndDateFilter] = useState('');

    const [pedidosMesero, setPedidosMesero] = useState([]);
    const [loadingPedidos, setLoadingPedidos] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [selectedMesero, setSelectedMesero] = useState(null);
    const [detailError, setDetailError] = useState(null);
    const { begin } = useLatestRequest();
    const { begin: beginDetail, invalidate: invalidateDetail } = useLatestRequest();

    const fetchData = useCallback(async (startDate = '', endDate = '') => {
        const isCurrent = begin();
        invalidateDetail();
        setError(null);
        setDetailError(null);
        setShowModal(false);
        setPedidosMesero([]);
        setSelectedMesero(null);
        setLoadingPedidos(false);
        try {
            setLoading(true);
            const result = await getRendimientoPersonal(startDate, endDate);
            if (!isCurrent()) return;
            setData(result);
            setStartDateFilter(startDate);
            setEndDateFilter(endDate);
        } catch {
            if (!isCurrent()) return;
            setError('Error al obtener el rendimiento del personal');
        } finally {
            if (isCurrent()) setLoading(false);
        }
    }, [begin, invalidateDetail]);

    const fetchPedidosMesero = async (usuarioId, meseroNombre) => {
        const isCurrent = beginDetail();
        setDetailError(null);
        setPedidosMesero([]);
        setShowModal(true);
        try {
            setLoadingPedidos(true);
            setSelectedMesero(meseroNombre);
            const result = await getPedidosMeseroRendimiento(usuarioId, startDateFilter, endDateFilter);
            if (!isCurrent()) return;
            setPedidosMesero(result);
            setShowModal(true);
        } catch {
            if (!isCurrent()) return;
            setDetailError('Error al obtener los pedidos del mesero');
        } finally {
            if (isCurrent()) setLoadingPedidos(false);
        }
    };

    const closeModal = () => {
        invalidateDetail();
        setLoadingPedidos(false);
        setDetailError(null);
        setShowModal(false);
        setPedidosMesero([]);
        setSelectedMesero(null);
    };

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { 
        data, loading, error, fetchData,
        pedidosMesero, loadingPedidos, showModal, selectedMesero, detailError,
        fetchPedidosMesero, closeModal
    };
};
