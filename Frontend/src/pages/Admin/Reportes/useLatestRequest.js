import { useCallback, useEffect, useRef } from 'react';

// Each report stream owns its requests independently (summary versus detail).
export function useLatestRequest() {
    const requestRef = useRef({ generation: 0, mounted: false });
    useEffect(() => {
        const lifecycle = requestRef.current;
        lifecycle.mounted = true;
        return () => {
            lifecycle.mounted = false;
            ++lifecycle.generation;
        };
    }, []);
    const invalidate = useCallback(() => { ++requestRef.current.generation; }, []);
    const begin = useCallback(() => {
        const lifecycle = requestRef.current;
        const generation = ++lifecycle.generation;
        return () => lifecycle.mounted && generation === lifecycle.generation;
    }, []);
    return { begin, invalidate };
}
