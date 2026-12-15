import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const apiTarget = process.env.VITE_PROXY_TARGET || 'http://localhost:8080';

const sharedServerOptions = {
  port: 5173,
  host: true,
  allowedHosts: [
    '.ngrok-free.app',
    '.ngrok-free.dev',
    '.ngrok.app',
    '.ngrok.io',
    '.ngrok.dev',
    'localhost',
    '127.0.0.1'
  ],
  headers: {
    'Cross-Origin-Opener-Policy': 'same-origin-allow-popups'
  },
  proxy: {
    '/api': {
      target: apiTarget,
      changeOrigin: true,
      xfwd: true
    },
    '/actuator/health': {
      target: apiTarget,
      changeOrigin: true,
      xfwd: true
    }
  }
};

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'],
      manifest: {
        id: '/',
        name: 'Vayu',
        short_name: 'Vayu',
        description: 'Log daily activities and see your carbon footprint in kg CO2e.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#F7F7F5',
        theme_color: '#2F5D50',
        lang: 'en',
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/actuator\//],
        runtimeCaching: [
          {
            urlPattern: ({ url }) =>
              url.pathname.startsWith('/api/') ||
              url.pathname.startsWith('/actuator/') ||
              url.hostname.includes('openstreetmap.org') ||
              url.origin !== self.location.origin,
            handler: 'NetworkOnly'
          }
        ]
      },
      devOptions: {
        enabled: true,
        navigateFallback: 'index.html'
      }
    })
  ],
  server: sharedServerOptions,
  preview: sharedServerOptions,
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/tests/setup.js',
    testTimeout: 15000
  }
});
