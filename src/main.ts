import './assets/main.css'
import './assets/modern.css' // Import modern design system

import { createApp } from 'vue'

import App from './App.vue'
import router from './router'
import vuetify from './plugins/vuetify'
import i18n from './plugins/i18n'
import { LOCALE_STORAGE_KEY, htmlLangFor, resolveLocale } from './config/locale'
import { installChunkRecovery } from './router/chunk-recovery'
import { peekPendingRouteFullPath } from './router/runtime'

// Register before router install/app mount so an initial route chunk rejection
// can be recovered before Vite's preload helper dispatches it.
if (import.meta.env.PROD) {
  installChunkRecovery(() => peekPendingRouteFullPath())
}

// `?lang=` wins over the stored preference, so the hreflang variants the sitemap
// advertises actually render in that language (B-11).
const initialLocale = resolveLocale(window.location.search, window.localStorage)
i18n.global.locale.value = initialLocale
document.documentElement.lang = htmlLangFor(initialLocale)
try {
  window.localStorage.setItem(LOCALE_STORAGE_KEY, initialLocale)
} catch {
  // Storage can be blocked; the URL parameter still applied.
}

const app = createApp(App)

app.use(router)
app.use(vuetify)
app.use(i18n)

app.mount('#app')

// Offline support for the in-site tools (G-06).
// Registered only in production: a service worker in dev would interleave with
// Vite's HMR module graph and cache unbundled modules.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Offline support is an enhancement; never break the app over it.
    })
  })
}
