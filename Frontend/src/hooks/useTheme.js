import { useSyncExternalStore } from 'react';

const readTheme = () => {
    try { return localStorage.getItem('cafe_theme') === 'dark' ? 'dark' : 'light'; }
    catch { return 'light'; }
};

let theme = readTheme();
const listeners = new Set();
const applyTheme = () => {
    if (theme === 'dark') document.documentElement.dataset.theme = 'dark';
    else document.documentElement.removeAttribute('data-theme');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#141210' : '#FCFAF8');
};
applyTheme();

const updateTheme = value => {
    theme = value === 'dark' ? 'dark' : 'light';
    applyTheme();
    listeners.forEach(listener => listener());
};
window.addEventListener('storage', event => {
    if (event.key === 'cafe_theme' || event.key === null) updateTheme(readTheme());
});
const subscribe = listener => { listeners.add(listener); return () => listeners.delete(listener); };

export const useTheme = () => {
    const currentTheme = useSyncExternalStore(subscribe, () => theme);
    const setTheme = value => {
        updateTheme(value);
        try { localStorage.setItem('cafe_theme', theme); } catch { /* Keep the theme usable without storage. */ }
    };
    return { theme: currentTheme, setTheme, toggleTheme: () => setTheme(currentTheme === 'dark' ? 'light' : 'dark') };
};
