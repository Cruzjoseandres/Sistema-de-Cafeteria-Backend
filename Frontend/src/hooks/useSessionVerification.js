import { useCallback, useEffect, useRef, useState } from 'react';
import { getUserInfo, removeAccessToken, saveCsrfToken, saveUserInfo } from '../../utils/TokenUtilities.js';
import { getProfile } from '../../services/AuthService.js';

export const useSessionVerification = () => {
    const [sessionStatus, setSessionStatus] = useState('loading');
    const requestRef = useRef({ id: 0 });

    const retrySession = useCallback(async () => {
        const request = ++requestRef.current.id;
        const currentUser = getUserInfo();
        if (window.location.pathname === '/login') {
            setSessionStatus('ready');
            return;
        }
        if (!currentUser) setSessionStatus('loading');
        try {
            const profile = await getProfile();
            if (request !== requestRef.current.id) return;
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
            if (request !== requestRef.current.id) return;
            if (error?.response?.status === 401) {
                removeAccessToken();
                setSessionStatus('ready');
            } else {
                setSessionStatus(getUserInfo() ? 'ready' : 'unavailable');
            }
        }
    }, []);

    useEffect(() => {
        const requests = requestRef.current;
        void retrySession();
        const intervalId = setInterval(retrySession, 300000);
        return () => {
            ++requests.id;
            clearInterval(intervalId);
        };
    }, [retrySession]);

    return { sessionStatus, retrySession };
};
