import { useState, useEffect, useCallback } from 'react';
import { useLatestRequest } from '../useLatestRequest';
import { getVentasProducto } from '../../../../../services/ReporteService';

export const useVentasProducto = () => {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const { begin } = useLatestRequest();

    const fetchData = useCallback(async (startDate = null, endDate = null) => {
        const isCurrent = begin();
        setError(null);
        try {
            setLoading(true);
            const result = await getVentasProducto(startDate, endDate);
            if (!isCurrent()) return;
            setData(result);
        } catch {
            if (!isCurrent()) return;
            setError('Error al obtener ventas por producto');
        } finally {
            if (isCurrent()) setLoading(false);
        }
    }, [begin]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    return { data, loading, error, fetchData };
};
