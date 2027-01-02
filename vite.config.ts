import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, URL } from 'node:url'

import type { Plugin } from 'vite'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import vuetify from 'vite-plugin-vuetify'

interface BuildManifestEntry {
  file?: string
  name?: string
  src?: string
  isEntry?: boolean
  isDynamicEntry?: boolean
  imports?: string[]
  dynamicImports?: string[]
  css?: string[]
  assets?: string[]
}

/**
 * The collage route renders these three async components on its initial frame.
 * Other collage dynamic chunks (animation settings / GIF+APNG encoders /
 * automation dialog) are interaction-only and must NOT be pulled into the
 * first-visit service-worker precache; they are cached on actual request by the
 * worker's cache-first asset handler.
 */
const OFFLINE_COLLAGE_DYNAMIC_MODULES = [
  'sub/batch-image-collage/components/PresetPicker.vue',
  'sub/batch-image-collage/components/DiagnosticsPanel.vue',
  'sub/batch-image-collage/components/ToolFaq.vue',
  // Task executor loads only when the user generates, but offline "one visit then
  // generate again" still needs it in the collage offline graph.
  'sub/batch-image-collage/tasks/executor.ts',
  // Non-English copy group chunks load on demand (initial ?lang= or language switch)
  // and are precached with the collage graph so switching language offline also works.
  'sub/batch-image-collage/i18n/locales/zh-ja.ts',
  'sub/batch-image-collage/i18n/locales/es-fr.ts',
  'sub/batch-image-collage/i18n/locales/de-nl.ts',
  'sub/batch-image-collage/i18n/locales/ko.ts',
]

/**
 * Builds the minimal offline precache graph from Vite's real manifest:
 * - `root`: the initial document/root closure (JS/CSS/fonts) needed to render
 *   `/` offline;
 * - `collage`: only the collage route's own chunk + CSS + initially rendered
 *   async components (+ their static imports) needed for the documented
 *   "offline after one visit with a successful generation" contract.
 * No unrelated toolkit / image-fit / collage-interaction chunk is included.
 */
function buildOfflinePrecacheManifest(manifest: Record<string, BuildManifestEntry>) {
  const collect = (roots: string[]): Set<string> => {
    const files = new Set<string>()
    const visited = new Set<string>()
    const walk = (key: string) => {
      if (visited.has(key)) return
      visited.add(key)
      const entry = manifest[key]
      if (!entry) throw new Error(`offline precache: manifest entry missing for ${key}`)
      if (entry.file && /\.(?:js|css|woff2?|ttf|ico|svg)$/i.test(entry.file)) files.add(entry.file)
      for (const css of entry.css ?? []) files.add(css)
      for (const asset of entry.assets ?? []) files.add(asset)
      for (const imported of entry.imports ?? []) walk(imported)
    }
    for (const key of roots) walk(key)
    return files
  }

  if (!manifest['index.html']?.file) throw new Error('offline precache: index.html entry missing')
  const root = collect(['index.html'])

  const collageKey = Object.keys(manifest).find((key) => {
    const entry = manifest[key]
    return entry.isDynamicEntry && entry.file?.startsWith('assets/ImageCollageView-') && entry.file.endsWith('.js')
  })
  if (!collageKey) throw new Error('offline precache: collage route entry missing')
  for (const moduleKey of OFFLINE_COLLAGE_DYNAMIC_MODULES) {
    if (!manifest[moduleKey]?.file) {
      throw new Error(`offline precache: required collage initial async module missing: ${moduleKey}`)
    }
  }
  const collageAll = collect([collageKey, ...OFFLINE_COLLAGE_DYNAMIC_MODULES])

  const rootFiles = [...root].sort()
  const collageFiles = [...collageAll].filter((file) => !root.has(file)).sort()
  const assets = [...new Set([...rootFiles, ...collageFiles])].sort()
  return { version: 2, root: rootFiles, collage: collageFiles, assets }
}

/**
 * Writes the minimal offline precache manifest from Vite's real build graph.
 * Must run after Vite has written `.vite/manifest.json` (closeBundle).
 */
function serviceWorkerManifest(): Plugin {
  let outDir = 'dist'
  return {
    name: 'collage-sw-manifest',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const manifestFile = path.join(outDir, '.vite', 'manifest.json')
      const manifest = JSON.parse(readFileSync(manifestFile, 'utf8')) as Record<string, BuildManifestEntry>
      const offlineManifest = buildOfflinePrecacheManifest(manifest)
      writeFileSync(path.join(outDir, 'sw-manifest.json'), JSON.stringify(offlineManifest, null, 2))
    },
  }
}

/** Avoid shipping Vuetify's unused date adapter (no date/calendar components are used). */
function compactVuetifyDateAdapter(): Plugin {
  const adapterShim = fileURLToPath(new URL('./src/shims/vuetify-date-adapter.ts', import.meta.url))
  const dateShim = fileURLToPath(new URL('./src/shims/vuetify-date.ts', import.meta.url))
  return {
    name: 'compact-vuetify-date-adapter',
    enforce: 'pre',
    resolveId(source, importer) {
      if (!importer?.includes('/vuetify/')) return null
      if (source.endsWith('/composables/date/date.js') || (source === './date.js' && importer.includes('/vuetify/lib/composables/date/'))) return dateShim
      if (source === './adapters/vuetify.js' && importer.endsWith('/vuetify/lib/composables/date/date.js')) return adapterShim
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

const SITE_PUBLIC_VIEW = /\/src\/views\/ToolsView\.vue/
const SITE_AUTH_VIEW = /\/src\/views\/(?:LoginView|RegisterView|ProfileView|ForgotPasswordView|ClientAuthView)\.vue/
const SHARED_APP = /\/src\/(?:router\/runtime\.ts|stores\/user\.ts|data\/tools\.ts|i18n\/runtime\.ts|locales\/catalog\.ts|lib\/zip-store\.ts|plugins\/(?:i18n|vuetify)\.ts|config\/(?:features|locale)\.ts)$|\/sub\/image-fit-tools\/i18n\/base\.ts$/

// https://vite.dev/config/
// Stamped into the bundle so a production issue can be tied to a build (O-12).
const BUILD_ID = `${new Date().toISOString().slice(0, 19)}Z-${process.env.GITHUB_SHA?.slice(0, 7) ?? 'local'}`

// One-off B28 production hotfix: the three confirmed JS chunks below were cached
// as text/html at their old hashed URLs. Salt only their Rollup chunk hash so
// Vite emits fresh URLs and propagates the new dependency hashes natively.
const B28_HOTFIX_SALT = 'b28-hotfix-window-api-png-output-edge-detect-v1'
const B28_HOTFIX_CHUNKS = new Set(['window-api', 'png-output', 'EdgeDetectView'])
const b28HotfixChunkSalt = {
  name: 'b28-hotfix-chunk-salt',
  augmentChunkHash(chunkInfo: { name: string }) {
    return B28_HOTFIX_CHUNKS.has(chunkInfo.name) ? B28_HOTFIX_SALT : undefined
  },
}

export default defineConfig({
  define: {
    __BUILD_ID__: JSON.stringify(BUILD_ID),
    // The app uses Composition API only; Vuetify 3 checks this flag for its legacy mixin.
    __VUE_OPTIONS_API__: false,
  },
  build: {
    manifest: true,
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
          // Table/virtual-scroll/selection-control-group shims are only imported by
          // non-fit lazy routes; let Rollup bundle them with those route chunks.
          if (/\/src\/shims\/vuetify-(?:virtual-scroll|selection-control-group)\.ts$/.test(id)) return undefined
          // The progress spinner is used only by lazy history/client-auth views (not the
          // initial shell, fit routes or collage offline graph); give it its own lazy chunk.
          if (/\/src\/shims\/vuetify-progress-circular\.ts$/.test(id)) return 'lazy-progress'
          if (
            id === '\0vite/preload-helper.js' ||
            id === '\0plugin-vue:export-helper' ||
            /\/logo\.svg$/.test(id) ||
            id.includes('/src/shims/') ||
            SHARED_APP.test(id)
          ) {
            return 'vendor'
          }
          if (/\/sub\/(?:document-photo-resizer\/views\/DocumentPhotoView|social-avatar-maker\/views\/SocialAvatarView)\.vue/.test(id)) return undefined
          // Keep each fit route's own eight-language catalog out of the shared workbench
          // chunk so Document Photo does not download Social Avatar copy (and vice versa).
          if (/\/sub\/(?:document-photo-resizer|social-avatar-maker)\/i18n\//.test(id)) return undefined
          // The API dialog is a real async interaction component (defineAsyncComponent);
          // exclude all of its SFC sub-modules so it stays its own on-demand chunk.
          if (/\/sub\/image-fit-tools\/components\/AutomationDialog\.vue(?:\?|$)/.test(id)) return undefined
          if (/\/sub\/(?:image-fit-tools|document-photo-resizer|social-avatar-maker)\//.test(id)) return 'ImageFitWorkbench'
          if (SITE_PUBLIC_VIEW.test(id) || SITE_AUTH_VIEW.test(id)) return 'site-public'
          // VSelect, VForm and VSwitch are only used by lazy non-fit routes; keep them
          // (and their exclusive dependency trees) out of the initial vendor chunk so
          // every route/first-paint does not download them. Shared Vuetify primitives stay in vendor.
          if (/\/node_modules\/vuetify\/lib\/components\/(?:VSelect|VForm|VSwitch)\//.test(id)) return undefined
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
    // Playwright's dev:site webServer sets MEMEJPGB_DISABLE_VUE_DEVTOOLS=1 so the
    // local-only vueDevTools inspector (and its RPC WebSocket) stays off in tests.
    // Normal dev, build, HMR and product requests keep vueDevTools() enabled.
    ...(process.env.MEMEJPGB_DISABLE_VUE_DEVTOOLS === '1' ? [] : [vueDevTools()]),
    vuetify({ autoImport: true }),
    b28HotfixChunkSalt,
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
