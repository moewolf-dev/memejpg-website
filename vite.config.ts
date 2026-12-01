import { fileURLToPath, URL } from 'node:url'

import type { Plugin } from 'vite'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import vuetify from 'vite-plugin-vuetify'

/**
 * Emits the list of hashed build assets so the service worker can precache them.
 * Without it the worker would only learn chunk names on the second visit, and the
 * promised "offline after one visit" would silently depend on timing.
 */
function serviceWorkerManifest(): Plugin {
  return {
    name: 'collage-sw-manifest',
    apply: 'build',
    generateBundle(_options, bundle) {
      const assets = Object.keys(bundle).filter((file) => /\.(?:js|css|woff2?|ico|svg)$/i.test(file))
      this.emitFile({
        type: 'asset',
        fileName: 'sw-manifest.json',
        source: JSON.stringify({ version: 1, assets }, null, 2),
      })
    },
  }
}

// https://vite.dev/config/
// Stamped into the bundle so a production issue can be tied to a build (O-12).
const BUILD_ID = `${new Date().toISOString().slice(0, 19)}Z-${process.env.GITHUB_SHA?.slice(0, 7) ?? 'local'}`

export default defineConfig({
  define: {
    __BUILD_ID__: JSON.stringify(BUILD_ID),
  },
  plugins: [
    vue(),
    vueDevTools(),
    vuetify({ autoImport: true }),
    serviceWorkerManifest(),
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
