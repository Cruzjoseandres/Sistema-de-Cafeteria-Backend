// Configuración centralizada de la API
// En desarrollo: usa localhost
// En producción: usa la variable de entorno VITE_API_URL

if (import.meta.env.PROD && !import.meta.env.VITE_API_URL) {
    console.error('Falta VITE_API_URL en la compilación de producción del frontend.');
}

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
