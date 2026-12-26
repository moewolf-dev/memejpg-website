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

/** Avoid shipping Vuetify's unused date adapter (no date/calendar components are used). */
function compactVuetifyDateAdapter(): Plugin {
  const shim = fileURLToPath(new URL('./src/shims/vuetify-date-adapter.ts', import.meta.url))
  return {
    name: 'compact-vuetify-date-adapter',
    enforce: 'pre',
    resolveId(source, importer) {
      if (source === './adapters/vuetify.js' && importer?.endsWith('/vuetify/lib/composables/date/date.js')) return shim
      return null
    },
  }
}

const TOOLKIT_VIEW_PATH =
  /\/sub\/(?:exif-cleaner|trim-image-borders|image-diff|image-size-report|nine-grid-slice|colorblind-sim|region-mosaic|palette-css|blurhash|icc-viewer|color-replace|animation-frames|extract-thumbnail|histogram-view|watermark)\//

// https://vite.dev/config/
// Stamped into the bundle so a production issue can be tied to a build (O-12).
const BUILD_ID = `${new Date().toISOString().slice(0, 19)}Z-${process.env.GITHUB_SHA?.slice(0, 7) ?? 'local'}`

export default defineConfig({
  define: {
    __BUILD_ID__: JSON.stringify(BUILD_ID),
  },
  build: {
    // Terser trims gzip versus esbuild while keeping runtime behaviour identical.
    minify: 'terser',
    terserOptions: {
      compress: { passes: 3, toplevel: true },
      mangle: { toplevel: true },
      format: { comments: false },
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          // The 15 image-toolkit routes share one lazy chunk: a single gzip stream
          // avoids paying the dictionary/header cost 15 times while still loading
          // only when a toolkit tool page is visited.
          if (TOOLKIT_VIEW_PATH.test(id)) return 'toolkit-views'
          if (id.includes('/sub/image-toolkit/') || id.includes('/src/lib/zip-store')) return 'toolkit-shared'
          if (id.includes('/node_modules/@vue/') || id.includes('/node_modules/vue/')) return 'vendor'
          return undefined
        },
      },
    },
  },
  optimizeDeps: {
    // Vuetify auto-import resolves template tags to component subpaths after the
    // initial dependency scan. Prebundle every used component so a fresh dev server
    // does not re-optimize and reload the page when a route/async dialog first loads
    // (reloads leave the Vite client on stale chunks and break async UI state).
    include: [
      'vuetify/components/VAlert',
      'vuetify/components/VApp',
      'vuetify/components/VAppBar',
      'vuetify/components/VAvatar',
      'vuetify/components/VBtn',
      'vuetify/components/VBtnToggle',
      'vuetify/components/VCard',
      'vuetify/components/VCheckbox',
      'vuetify/components/VChip',
      'vuetify/components/VDialog',
      'vuetify/components/VDivider',
      'vuetify/components/VExpansionPanel',
      'vuetify/components/VFooter',
      'vuetify/components/VForm',
      'vuetify/components/VGrid',
      'vuetify/components/VIcon',
      'vuetify/components/VImg',
      'vuetify/components/VList',
      'vuetify/components/VMain',
      'vuetify/components/VMenu',
      'vuetify/components/VNavigationDrawer',
      'vuetify/components/VProgressCircular',
      'vuetify/components/VProgressLinear',
      'vuetify/components/VSelect',
      'vuetify/components/VSlider',
      'vuetify/components/VSnackbar',
      'vuetify/components/VSwitch',
      'vuetify/components/VTable',
      'vuetify/components/VTextField',
      'vuetify/components/VTooltip',
    ],
  },
  plugins: [
    vue(),
    vueDevTools(),
    vuetify({ autoImport: true }),
    compactVuetifyDateAdapter(),
    serviceWorkerManifest(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // Sub-service sources live in ./sub but are served under /tools/<slug>.
      // Keep this alias in sync with tsconfig.app.json and vitest.config.ts.
      '@sub': fileURLToPath(new URL('./sub', import.meta.url)),
      // The app only uses nested trees + {placeholder} interpolation + te; the
      // compact runtime is behaviour-equivalent for those (checked by unit/E2E)
      // and avoids shipping vue-i18n's message compiler in the frozen JS budget.
      'vue-i18n': fileURLToPath(new URL('./src/i18n/runtime.ts', import.meta.url)),
      // The site uses a small router surface (static routes, RouterLink/RouterView,
      // push/replace/query); the compact runtime avoids vue-router's ~20 kB gzip.
      'vue-router': fileURLToPath(new URL('./src/router/runtime.ts', import.meta.url)),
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
