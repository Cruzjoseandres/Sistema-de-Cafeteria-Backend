import { useCallback, useEffect, useRef, useState } from 'react';
import { getUserInfo, removeAccessToken, saveCsrfToken, saveUserInfo, getSessionEpoch, subscribeSessionEpoch } from '../../utils/TokenUtilities.js';
import { getProfile } from '../../services/AuthService.js';

export const useSessionVerification = () => {
    const [sessionStatus, setSessionStatus] = useState('loading');
    const requestRef = useRef({ id: 0 });
    const mountedRef = useRef(false);

    const retrySession = useCallback(async () => {
        const sessionEpoch = getSessionEpoch();
        const request = ++requestRef.current.id;
        const isCurrent = () => mountedRef.current && request === requestRef.current.id && sessionEpoch === getSessionEpoch();
        const currentUser = getUserInfo();
        if (window.location.pathname === '/login') {
            setSessionStatus('ready');
            return;
        }
        if (!currentUser) setSessionStatus('loading');
        try {
            const profile = await getProfile();
            if (!isCurrent()) return;
            if (profile?.csrf_token) saveCsrfToken(profile.csrf_token);
            if (profile?.userId && profile?.rol) {
                saveUserInfo({
                    id: profile.userId,
                    username: profile.username,
                    rol: profile.rol,
                    persona: currentUser?.persona,
                });
            }
            setSessionStatus('ready');
        } catch (error) {
            if (!isCurrent()) return;
            if (error?.response?.status === 401) {
                removeAccessToken();
                setSessionStatus('ready');
            } else {
                setSessionStatus(getUserInfo() ? 'ready' : 'unavailable');
            }
        }
    }, []);

    useEffect(() => {
        mountedRef.current = true;
        const requests = requestRef.current;
        // Local auth transitions supersede verification, including an unavailable gate.
        const unsubscribe = subscribeSessionEpoch(() => {
            if (mountedRef.current) setSessionStatus('ready');
        });
        void retrySession();
        const intervalId = setInterval(retrySession, 300000);
        return () => {
            mountedRef.current = false;
            unsubscribe();
            ++requests.id;
            clearInterval(intervalId);
        };
    }, [retrySession]);

    return { sessionStatus, retrySession };
};
