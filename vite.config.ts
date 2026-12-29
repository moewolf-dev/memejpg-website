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

/** Replaces unused/heavy Vuetify component trees with lightweight markup-compatible shims. */
function compactVuetifyUnused(): Plugin {
  const chipGroupShim = fileURLToPath(new URL('./src/shims/vuetify-chip-group.ts', import.meta.url))
  const imgShim = fileURLToPath(new URL('./src/shims/vuetify-img.ts', import.meta.url))
  const progressShim = fileURLToPath(new URL('./src/shims/vuetify-progress-circular.ts', import.meta.url))
  const virtualScrollShim = fileURLToPath(new URL('./src/shims/vuetify-virtual-scroll.ts', import.meta.url))
  const expansionShim = fileURLToPath(new URL('./src/shims/vuetify-expansion.ts', import.meta.url))
  const listChildrenShim = fileURLToPath(new URL('./src/shims/vuetify-list-children.ts', import.meta.url))
  const listShim = fileURLToPath(new URL('./src/shims/vuetify-list.ts', import.meta.url))
  const selectionGroupShim = fileURLToPath(new URL('./src/shims/vuetify-selection-control-group.ts', import.meta.url))
  const sliderShim = fileURLToPath(new URL('./src/shims/vuetify-slider.ts', import.meta.url))
  const menuShim = fileURLToPath(new URL('./src/shims/vuetify-menu.ts', import.meta.url))
  const dialogShim = fileURLToPath(new URL('./src/shims/vuetify-dialog.ts', import.meta.url))
  const chipShim = fileURLToPath(new URL('./src/shims/vuetify-chip.ts', import.meta.url))
  const selectionShim = fileURLToPath(new URL('./src/shims/vuetify-selection.ts', import.meta.url))
  const transitionsShim = fileURLToPath(new URL('./src/shims/vuetify-transitions.ts', import.meta.url))
  const alertShim = fileURLToPath(new URL('./src/shims/vuetify-alert.ts', import.meta.url))
  const localeShim = fileURLToPath(new URL('./src/shims/vuetify-locale.ts', import.meta.url))
  const colorShim = fileURLToPath(new URL('./src/shims/vuetify-color-utils.ts', import.meta.url))
  const iconsShim = fileURLToPath(new URL('./src/shims/vuetify-icons.ts', import.meta.url))
  const gridShim = fileURLToPath(new URL('./src/shims/vuetify-grid.ts', import.meta.url))
  const cardShim = fileURLToPath(new URL('./src/shims/vuetify-card.ts', import.meta.url))
  const buttonShim = fileURLToPath(new URL('./src/shims/vuetify-button.ts', import.meta.url))
  const iconShim = fileURLToPath(new URL('./src/shims/vuetify-icon.ts', import.meta.url))
  const avatarShim = fileURLToPath(new URL('./src/shims/vuetify-avatar.ts', import.meta.url))
  const dividerShim = fileURLToPath(new URL('./src/shims/vuetify-divider.ts', import.meta.url))
  const tableShim = fileURLToPath(new URL('./src/shims/vuetify-table.ts', import.meta.url))
  return {
    name: 'compact-vuetify-unused',
    enforce: 'pre',
    resolveId(source, importer) {
      if (source === 'vuetify/components/VChip' || (source === './VChip.js' && importer?.includes('/VChip/'))) return chipShim
      if (source === 'vuetify/components/VCheckbox' || (source === 'vuetify/components/VSwitch')) return selectionShim
      if ((source === './VCheckbox.js' && importer?.includes('/VCheckbox/')) || (source === './VSwitch.js' && importer?.includes('/VSwitch/'))) return selectionShim
      if (source === 'vuetify/components/VAlert' || (source === './VAlert.js' && importer?.includes('/VAlert/'))) return alertShim
      if (source === 'vuetify/components/VBtn' || source === 'vuetify/components/VBtnToggle') return buttonShim
      if (source === 'vuetify/components/VIcon' || (importer?.includes('/vuetify/') && (source === '../VIcon/index.js' || source === '../VIcon/VIcon.js' || source.endsWith('/VIcon/index.js')))) return iconShim
      if (source === 'vuetify/components/VAvatar' || (importer?.includes('/vuetify/') && (source === '../VAvatar/index.js' || source === '../VAvatar/VAvatar.js' || source.endsWith('/VAvatar/index.js')))) return avatarShim
      if (source === 'vuetify/components/VDivider' || (importer?.includes('/vuetify/') && (source === '../VDivider/index.js' || source === '../VDivider/VDivider.js' || source.endsWith('/VDivider/index.js')))) return dividerShim
      if (source === 'vuetify/components/VTable' || (importer?.includes('/vuetify/') && (source === '../VTable/index.js' || source === '../VTable/VTable.js' || source.endsWith('/VTable/index.js') || source.endsWith('/VTable/VTable.js')))) return tableShim
      if (source.endsWith('/VExpansionPanel/index.js') || source === 'vuetify/components/VExpansionPanel') return expansionShim
      if (source.endsWith('/VCheckbox/index.js') && importer?.includes('/vuetify/')) return selectionShim
      if (source.endsWith('/transitions/index.js') && importer?.includes('/vuetify/')) return transitionsShim
      if (['VRow', 'VCol'].includes(source.split('/').pop() ?? '') && source.startsWith('vuetify/components/')) return gridShim
      if (source === 'vuetify/components/VCard' || (['VCard', 'VCardItem', 'VCardTitle', 'VCardSubtitle', 'VCardText', 'VCardActions'].includes(source.split('/').pop() ?? '') && source.startsWith('vuetify/components/'))) return cardShim
      if (!importer?.includes('/vuetify/')) return null
      if (source.endsWith('/colorUtils.js')) return colorShim
      if (source.endsWith('/composables/locale.js')) return localeShim
      if (source.endsWith('/composables/icons.js')) return iconsShim
      if ((source === './VBtn.js' && importer?.includes('/VBtn/')) || (source === './VBtnToggle.js' && importer?.includes('/VBtnToggle/'))) return buttonShim
      if (['./VCard.js', './VCardItem.js', './VCardTitle.js', './VCardSubtitle.js', './VCardText.js'].includes(source) && importer?.includes('/VCard/')) return cardShim
      if ((source === './VRow.js' || source === './VCol.js') && importer?.includes('/VGrid/')) return gridShim
      if (source.endsWith('/VChipGroup/VChipGroup.js')) return chipGroupShim
      if (source.endsWith('/VImg/index.js')) return imgShim
      if (source === './VProgressCircular.js' && importer.includes('/VProgressCircular/')) return progressShim
      if (source.endsWith('/VVirtualScroll/index.js')) return virtualScrollShim
      if (source === './VList.js' && importer.includes('/VList/')) return listShim
      if (source === './VListItem.js' && importer.includes('/VList/')) return listShim
      if (source === './VListChildren.js' && importer.includes('/VList/')) return listChildrenShim
      if (source.endsWith('/VSelectionControlGroup/VSelectionControlGroup.js')) return selectionGroupShim
      if (source === './VSlider.js' && importer.includes('/VSlider/')) return sliderShim
      if (source === './VMenu.js' && importer.includes('/VMenu/')) return menuShim
      if (source === './VDialog.js' && importer.includes('/VDialog/')) return dialogShim
      return null
    },
  }
}

/** Drops Vuetify's pointer-ripple directive JS (cosmetic press animation only). */
function compactVuetifyRipple(): Plugin {
  const shim = fileURLToPath(new URL('./src/shims/vuetify-ripple.ts', import.meta.url))
  return {
    name: 'compact-vuetify-ripple',
    enforce: 'pre',
    resolveId(source, importer) {
      if (source.endsWith('/directives/ripple/index.js') && importer?.includes('/vuetify/')) return shim
      return null
    },
  }
}

/** Drops Vuetify's unused VProgressLinear dependency from the loader helper. */
function compactVuetifyLoader(): Plugin {
  const shim = fileURLToPath(new URL('./src/shims/vuetify-loader.ts', import.meta.url))
  return {
    name: 'compact-vuetify-loader',
    enforce: 'pre',
    resolveId(source, importer) {
      if (source.endsWith('/composables/loader.js') && importer?.includes('/vuetify/')) return shim
      return null
    },
  }
}

const TOOLKIT_VIEW_PATH =
  /\/sub\/(?:exif-cleaner|trim-image-borders|image-diff|image-size-report|nine-grid-slice|colorblind-sim|region-mosaic|palette-css|blurhash|icc-viewer|color-replace|animation-frames|extract-thumbnail|histogram-view|watermark|metadata-compare|unsharp-mask|chroma-key|exif-rename|long-image-slice|rgb-split|magic-format-detect|flatten-background|pixel-nearest|circle-crop|threshold|color-picker-contrast|exif-copyright|batch-flip|normal-map|add-border|duotone|alpha-extract|color-correct|pwa-icons|blank-detect|blend-modes|sprite-split|blur-detect|sprite-pack|exposure-detect|scale-measure|percent-crop|rotate-expand|channel-merge|mask-coverage|median-denoise|alpha-mask|histogram-equalize|emboss|connected-components|dither|clahe)\//
const SITE_PUBLIC_VIEW = /\/src\/views\/(?:AboutView|DownloadView|PricingView|ToolsView|HistoryView|PrivacyView|TermsView|NotFound|DocsView)\.vue/
const SITE_AUTH_VIEW = /\/src\/views\/(?:LoginView|RegisterView|ProfileView|ForgotPasswordView|ClientAuthView)\.vue/
const COLLAGE_ASYNC = /\/sub\/(?:batch-image-collage|image-fit-tools)\/components\/(?:AnimationSettings|AutomationDialog|DiagnosticsPanel|PresetPicker|ToolFaq)\.vue/
const SHARED_APP = /\/src\/(?:router\/runtime\.ts|stores\/user\.ts|data\/tools\.ts|i18n\/runtime\.ts|locales\/catalog\.ts|lib\/zip-store\.ts|plugins\/(?:i18n|vuetify)\.ts|config\/(?:features|locale)\.ts)$|\/sub\/image-fit-tools\/i18n\/base\.ts$/

// https://vite.dev/config/
// Stamped into the bundle so a production issue can be tied to a build (O-12).
const BUILD_ID = `${new Date().toISOString().slice(0, 19)}Z-${process.env.GITHUB_SHA?.slice(0, 7) ?? 'local'}`

export default defineConfig({
  define: {
    __BUILD_ID__: JSON.stringify(BUILD_ID),
    // The app uses Composition API only; Vuetify 3 checks this flag for its legacy mixin.
    __VUE_OPTIONS_API__: false,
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
          // Keep route/component boundaries lazy while grouping small shared families
          // into single gzip streams to avoid paying per-chunk dictionary overhead.
          if (
            id === '\0vite/preload-helper.js' ||
            id === '\0plugin-vue:export-helper' ||
            /\/logo\.svg$/.test(id) ||
            id.includes('/src/shims/') ||
            id.endsWith('/sub/image-fit-tools/automation/schema.ts') ||
            /\/sub\/batch-image-collage\/browser\/(?:gif|apng)\.ts$/.test(id) ||
            SHARED_APP.test(id)
          ) {
            return 'vendor'
          }
          if (COLLAGE_ASYNC.test(id)) return 'vendor'
          if (/\/sub\/(?:document-photo-resizer\/views\/DocumentPhotoView|social-avatar-maker\/views\/SocialAvatarView)\.vue$/.test(id)) return undefined
          if (/\/sub\/(?:image-fit-tools|document-photo-resizer|social-avatar-maker)\//.test(id)) return 'ImageFitWorkbench'
          if (SITE_PUBLIC_VIEW.test(id) || SITE_AUTH_VIEW.test(id)) return 'site-public'
          // All 36 image-toolkit routes + shared toolkit code share one lazy chunk.
          if (TOOLKIT_VIEW_PATH.test(id) || id.includes('/sub/image-toolkit/')) return 'toolkit-views'
          if (id.includes('/node_modules/vuetify/') || id.includes('/node_modules/@vue/') || id.includes('/node_modules/vue/')) return 'vendor'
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
    compactVuetifyUnused(),
    compactVuetifyRipple(),
    compactVuetifyLoader(),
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
