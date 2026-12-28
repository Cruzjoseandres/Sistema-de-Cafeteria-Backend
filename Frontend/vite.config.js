import process from 'node:process'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { rewriteSetCookie } from './utils/apiProxy.js'

const isDevelopmentPwa = process.env.CF_PAGES_BRANCH === 'desarrollo' || process.env.VITE_APP_ENV === 'development'
const pwaShortName = process.env.VITE_PWA_SHORT_NAME || (isDevelopmentPwa ? 'Café DEV' : 'Café PRD')
const pwaName = process.env.VITE_PWA_NAME || (isDevelopmentPwa ? 'El Café de la Comadre DEV' : 'El Café de la Comadre')

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const devBackendUrl = (env.BACKEND_URL || 'http://localhost:3000').replace(/\/+$/, '')

  return {
    server: {
      host: true,
      port: 5173,
      watch: {
        usePolling: process.env.CHOKIDAR_USEPOLLING === 'true',
      },
      proxy: {
        '/api': {
          target: devBackendUrl,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api(?=\/|$)/, '') || '/',
          configure: (proxy) => {
            proxy.on('proxyRes', (proxyRes) => {
              const setCookie = proxyRes.headers['set-cookie']
              if (Array.isArray(setCookie)) {
                proxyRes.headers['set-cookie'] = setCookie.map((cookie) =>
                  rewriteSetCookie(cookie, false),
                )
              }
            })
          },
        },
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        workbox: {
          navigateFallbackDenylist: [/^\/api\//],
        },
        includeAssets: ['el-cafe-comadre-logo-transparent.png', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png'],
        manifest: {
          id: '/',
          start_url: '/',
          scope: '/',
          name: pwaName,
          short_name: pwaShortName,
          description: 'Menú digital y gestión de pedidos · El Café de la Comadre',
          lang: 'es',
          theme_color: '#FCFAF8',
          background_color: '#27242B',
          display: 'standalone',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any'
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any'
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable'
            }
          ]
        }
      })
    ],
  }
})
