// Configuración centralizada de la API
// En desarrollo: usa localhost (o VITE_API_URL si se define)
// En producción: usa VITE_API_URL o '/api' (proxy same-origin en Cloudflare Pages)

export const API_URL = (
    import.meta.env.VITE_API_URL ||
    (import.meta.env.PROD ? '/api' : 'http://localhost:3000')
).replace(/\/+$/, '');
