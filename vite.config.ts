import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import vuetify from 'vite-plugin-vuetify'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueDevTools(),
    vuetify({ autoImport: true }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // Sub-service sources live in ./sub but are served under /tools/<slug>.
      // Keep this alias in sync with tsconfig.app.json and vitest.config.ts.
      '@sub': fileURLToPath(new URL('./sub', import.meta.url)),
    },
  },
  server: {
    port: 5179,
    strictPort: true,
    proxy: {
      '/blog': {
        target: 'http://localhost:5181',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/blog/, ''),
      },
      // Proxy auth API requests to the worker API in development
      '/api/auth': {
        target: 'http://localhost:8787',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
})
