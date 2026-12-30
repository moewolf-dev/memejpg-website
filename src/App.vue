<template>
  <div :class="['v-application', 'v-layout', 'v-layout--full-height', 'v-locale--is-ltr', 'font-modern', themeClass]">
    <div class="v-application__wrap">
    <!-- Modern Glass Navbar -->
    <header :class="['v-toolbar', 'v-toolbar--density-default', 'elevation-0', themeClass, 'v-locale--is-ltr', 'v-app-bar', 'glass-effect']" class="mj-s1">
      <div class="v-toolbar__content mj-s2" >
      <v-container class="d-flex align-center py-0">
        <!-- Logo with Home Link -->
        <router-link to="/" class="d-flex align-center text-decoration-none mr-8">
          <img
            src="/logo.svg"
            alt="MemeJPG Logo"
            width="42"
            height="42"
            class="mr-3 flex-shrink-0 d-block"
          />

          <div class="d-flex flex-column">
            <h1 class="text-h6 font-weight-bold mb-0 text-high-emphasis font-modern">MemeJPG</h1>
          </div>
        </router-link>

        <!-- Desktop Navigation -->
        <div class="d-none d-xl-flex align-center">
          <v-btn
            v-for="link in navigation"
            :key="link.name"
            :to="link.external ? undefined : link.path"
            :href="link.external ? link.path : undefined"
            :target="link.external ? (link.target || '_blank') : undefined"
            variant="text"
            rounded="xl"
            class="mx-1 text-grey-darken-2 font-weight-medium text-none"
            :class="{ 'text-primary font-weight-bold': $route.path === link.path }"
          >
            {{ $t(link.name) }}
          </v-btn>
        </div>

        <v-spacer></v-spacer>

        <!-- Right Side Actions -->
        <div class="d-flex align-center">
          <v-btn
            icon
            variant="text"
            color="medium-emphasis"
            class="d-flex d-xl-none"
            :aria-label="$t('nav.openMenu')"
            data-testid="mobile-menu-open"
            @click="drawer = true"
          >
            <v-icon icon="mdi-menu" />
          </v-btn>

          <LanguageSwitcher />

          <!-- Theme Toggle -->
          <v-btn
            icon
            variant="text"
            color="medium-emphasis"
            class="ml-2"
            :aria-label="$t(themeLabel)"
            @click="toggleTheme"
          >
             <v-icon>{{ themeIcon }}</v-icon>
          </v-btn>

          <!-- User Auth Section -->
          <template v-if="userStore.isLoggedIn">
            <v-menu offset-y>
              <template v-slot:activator="{ props }">
                <v-btn
                  v-bind="props"
                  variant="text"
                  class="ml-2"
                  rounded="xl"
                >
                  <v-avatar size="32" color="primary" class="mr-2">
                    <v-icon size="20" color="white">mdi-account</v-icon>
                  </v-avatar>
                  <span class="hidden-sm-and-down">{{ userStore.user?.email?.split('@')[0] }}</span>
                  <v-icon end>mdi-chevron-down</v-icon>
                </v-btn>
              </template>
              <v-list density="compact" min-width="180">
                <v-list-item to="/profile" prepend-icon="mdi-account-circle">
                  <v-list-item-title>{{ $t('auth.profile.title') }}</v-list-item-title>
                </v-list-item>
                <v-divider />
                <v-list-item @click="userStore.logout()" prepend-icon="mdi-logout" class="text-error">
                  <v-list-item-title>{{ $t('auth.logout') }}</v-list-item-title>
                </v-list-item>
              </v-list>
            </v-menu>
          </template>
          <div v-else class="d-none d-xl-flex align-center">
            <v-btn
              to="/login"
              variant="text"
              density="comfortable"
              class="ml-2"
              rounded="xl"
            >
              {{ $t('auth.login.title') }}
            </v-btn>
            <v-btn
              to="/register"
              variant="text"
              density="comfortable"
              class="ml-1"
              rounded="xl"
            >
              {{ $t('auth.register.title') }}
            </v-btn>
          </div>
        </div>
      </v-container>
      </div>
    </header>

    <template v-if="drawer">
      <div class="mobile-nav-backdrop" @click.self="drawer = false">
        <nav class="mobile-nav-panel" :aria-label="$t('nav.openMenu')">
          <component
            :is="link.external ? 'a' : RouterLink"
            v-for="link in navigation"
            :key="link.name"
            :to="link.external ? undefined : link.path"
            :href="link.external ? link.path : undefined"
            :target="link.external ? (link.target || '_blank') : undefined"
            class="mobile-nav-link"
            @click="drawer = false"
          >
            {{ $t(link.name) }}
          </component>
          <div class="mobile-nav-sep" />
          <template v-if="!userStore.isLoggedIn">
            <RouterLink to="/login" class="mobile-nav-link" @click="drawer = false">{{ $t('auth.login.title') }}</RouterLink>
            <RouterLink to="/register" class="mobile-nav-link" @click="drawer = false">{{ $t('auth.register.title') }}</RouterLink>
          </template>
          <template v-else>
            <RouterLink to="/profile" class="mobile-nav-link" @click="drawer = false">{{ $t('auth.profile.title') }}</RouterLink>
            <button type="button" class="mobile-nav-link mobile-nav-button" @click="userStore.logout(); drawer = false">{{ $t('auth.logout') }}</button>
          </template>
        </nav>
      </div>
    </template>

    <main class="v-main mj-s3" >
      <RouterView v-if="!routeLoadError" />
      <v-container v-else class="py-10 route-load-error" role="alert" data-testid="route-load-error">
        <h1 class="text-h5 font-weight-bold mb-3">{{ $t('routeLoadErrorTitle') }}</h1>
        <p class="text-body-1 text-medium-emphasis mb-5">{{ $t('routeLoadErrorBody') }}</p>
        <v-btn color="primary" data-testid="route-load-retry" @click="retryRouteLoad">{{ $t('download.retry') }}</v-btn>
      </v-container>
    </main>

    <!-- Modern Footer -->
    <footer :class="['v-footer', themeClass, 'bg-surface', 'border-t', 'pt-16', 'pb-8']" class="mj-s4">
      <v-container>
        <v-row>
          <v-col cols="12" md="3" class="mb-8 mb-md-0">
            <div class="d-flex align-center mb-4">
              <img src="/logo.svg" alt="" width="32" height="32" class="flex-grow-0 mr-2 d-block" />
              <span class="text-h6 font-weight-bold text-high-emphasis">MemeJPG</span>
            </div>
            <p class="text-body-2 text-medium-emphasis mb-6 mj-s5" >
              {{ $t('nav.slogan') || 'Master your images with our professional suite of online tools.' }}
            </p>
            <div class="d-flex">
              <v-btn
                v-for="icon in socialIcons"
                :key="icon.name"
                :href="icon.url"
                target="_blank"
                variant="text"
                density="comfortable"
                color="grey-darken-1"
                :aria-label="icon.name"
                icon
                class="mr-2"
              >
                <v-icon>{{ icon.icon }}</v-icon>
              </v-btn>
            </div>
          </v-col>

          <v-col cols="6" md="2">
            <h4 class="text-subtitle-2 font-weight-bold mb-4 text-high-emphasis">{{ $t('ui.product') }}</h4>
            <div class="d-flex flex-column gap-2">
              <router-link to="/" class="text-body-2 text-medium-emphasis text-decoration-none hover:text-primary mb-2">{{ $t('ui.tools') }}</router-link>
              <router-link to="/download" class="text-body-2 text-medium-emphasis text-decoration-none hover:text-primary mb-2">{{ $t('nav.download') }}</router-link>
              <router-link to="/pricing" class="text-body-2 text-medium-emphasis text-decoration-none hover:text-primary mb-2">{{ $t('ui.pricing') }}</router-link>
            </div>
          </v-col>

          <v-col cols="6" md="2">
             <h4 class="text-subtitle-2 font-weight-bold mb-4 text-high-emphasis">{{ $t('ui.resources') }}</h4>
            <div class="d-flex flex-column gap-2">
              <a :href="blogPath" class="text-body-2 text-medium-emphasis text-decoration-none hover:text-primary mb-2">{{ $t('ui.blog') }}</a>
              <router-link to="/docs" class="text-body-2 text-medium-emphasis text-decoration-none hover:text-primary mb-2">{{ $t('nav.docs') }}</router-link>
              <router-link to="/about" class="text-body-2 text-medium-emphasis text-decoration-none hover:text-primary mb-2">{{ $t('ui.aboutUs') }}</router-link>
              <router-link to="/privacy" class="text-body-2 text-medium-emphasis text-decoration-none hover:text-primary mb-2">{{ $t('ui.privacy') }}</router-link>
              <router-link to="/terms" class="text-body-2 text-medium-emphasis text-decoration-none hover:text-primary mb-2">{{ $t('ui.terms') }}</router-link>
            </div>
          </v-col>

          <v-col cols="6" md="2">
            <h4 class="text-subtitle-2 font-weight-bold mb-4 text-high-emphasis">{{ $t('footer.friendlyLinks') }}</h4>
            <div class="d-flex flex-column gap-2">
              <a href="https://graphock.com" target="_blank" class="text-body-2 text-medium-emphasis text-decoration-none hover:text-primary mb-2">Graphock</a>
              <a href="https://moeicons.com" target="_blank" class="text-body-2 text-medium-emphasis text-decoration-none hover:text-primary mb-2">MoeIcons</a>
              <a href="https://monkeyknows.wiki" target="_blank" class="text-body-2 text-medium-emphasis text-decoration-none hover:text-primary mb-2">MonkeyKnows</a>
              <a href="https://poy8.com" target="_blank" class="text-body-2 text-medium-emphasis text-decoration-none hover:text-primary mb-2">Poy8</a>
            </div>
          </v-col>

          <v-col cols="12" md="3">
            <h4 class="text-subtitle-2 font-weight-bold mb-4 text-high-emphasis">{{ $t('nav.onlineTools') }}</h4>
            <div class="d-flex flex-wrap mj-s6" >
              <component
                :is="tool.route ? RouterLink : 'a'"
                v-for="tool in tools.filter((entry) => entry.available !== false)"
                :key="tool.id"
                :to="tool.route"
                v-bind="tool.route ? {} : { href: tool.url, target: '_blank', rel: 'noopener' }"
                class="text-caption text-medium-emphasis text-decoration-none hover:text-primary mj-s7"

              >
                {{ $t(tool.nameKey) }}
              </component>
            </div>
          </v-col>
        </v-row>

        <v-divider class="my-8"></v-divider>

        <div class="d-flex flex-column flex-md-row justify-space-between align-center text-caption text-medium-emphasis">
          <div class="mb-4 mb-md-0">
             © {{ new Date().getFullYear() }} {{ $t('footer.copyright') }}
          </div>
          <div class="d-flex align-center">
             <LanguageSwitcher />
             <v-btn
               icon
               variant="text"
               color="medium-emphasis"
               class="ml-2"
               :aria-label="$t(themeLabel)"
               @click="toggleTheme"
             >
               <v-icon>{{ themeIcon }}</v-icon>
             </v-btn>
          </div>
        </div>
      </v-container>
    </footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { RouterLink, RouterView } from 'vue-router'
import { useTheme } from 'vuetify'
import LanguageSwitcher from './components/LanguageSwitcher.vue'
import { useSEO } from './composables/useSEO'
import { tools } from './data/tools'
import { retryRouteLoad, useRouteLoadError } from './router/runtime'
import { useUserStore } from './stores/user'

const userStore = useUserStore()
const routeLoadError = useRouteLoadError()

// Initialize SEO management
useSEO()

const theme = useTheme()
// Theme mode: 'system' | 'light' | 'dark'
const themeMode = ref<'system' | 'light' | 'dark'>('system')

const themeClass = computed(() => (theme.global.name.value === 'dark' ? 'v-theme--dark' : 'v-theme--light'))

const themeIcon = computed(() => {
  // If system, show what it IS currently (or auto icon? User said "no auto button", but we need a button to toggle)
  // User said: "no auto button", just toggle light/dark.
  // If currently system, we show the icon for what the Next state would be? Or current?
  // Let's show current state icon.
  const current = theme.global.name.value
  return current === 'dark' ? 'mdi-weather-night' : 'mdi-weather-sunny'
})

const themeLabel = computed(() => {
  if (themeMode.value === 'system') return 'Auto' // We removed Auto button but logic remains if ever needed.
  // Actually, the button toggles between Light/Dark. The label should say what it SWITCHES TO, or what it IS?
  // User said earlier "Light theme text... Dark theme text...".
  // Standard is to describe function "Switch to Dark Mode" or current state "Light Mode".
  // Current logic returns 'Dark Mode' if dark.
  // Let's use i18n.
  return themeMode.value === 'dark' ? 'nav.theme.dark' : 'nav.theme.light'
})

const toggleTheme = () => {
    // If system, switch to the OPPOSITE of what system is currently showing to "force" a manual mode
    if (themeMode.value === 'system') {
        const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches
        themeMode.value = isDark ? 'light' : 'dark'
    } else {
        // Simple toggle
        themeMode.value = themeMode.value === 'dark' ? 'light' : 'dark'
    }

    applyTheme()
}

const applyTheme = () => {
    if (themeMode.value === 'system') {
        const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches
        theme.global.name.value = isDark ? 'dark' : 'light'
    } else {
        theme.global.name.value = themeMode.value
    }
    localStorage.setItem('theme-mode', themeMode.value)
}

onMounted(() => {
    const saved = localStorage.getItem('theme-mode') as 'system' | 'light' | 'dark' | null
    if (saved) themeMode.value = saved

    // Listen for system changes
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
        if (themeMode.value === 'system') applyTheme()
    })

    applyTheme()
})

const blogPath = typeof window !== 'undefined' ? `${window.location.origin}/blog` : '/blog'

const navigation = [
  { name: 'nav.home', path: '/' },
  { name: 'nav.onlineTools', path: '/tools' },
  { name: 'nav.docs', path: '/docs' },
  { name: 'nav.download', path: '/download' },
  { name: 'nav.pricing', path: '/pricing' },
  { name: 'nav.about', path: '/about' },
  { name: 'nav.blog', path: blogPath, external: true, target: '_self' },
]
const drawer = ref(false)

const socialIcons = [
  { name: 'GitHub', icon: 'mdi-github', url: 'https://github.com/moewolf-dev/memejpg-website' },
  { name: 'Twitter', icon: 'mdi-twitter', url: 'https://x.com/moewolf_design' },
]
</script>

<style>
.mobile-nav-backdrop {
  position: fixed;
  inset: 0;
  z-index: 2500;
  background: rgba(0, 0, 0, 0.45);
}
.mobile-nav-panel {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(300px, 86vw);
  overflow-y: auto;
  padding: 16px 12px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  box-shadow: -8px 0 30px rgba(0, 0, 0, 0.25);
}
.mobile-nav-link {
  display: block;
  width: 100%;
  padding: 10px 12px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
}
.mobile-nav-link:hover {
  background: rgba(128, 128, 128, 0.12);
}
.mobile-nav-sep {
  height: 1px;
  margin: 8px 4px;
  background: rgba(128, 128, 128, 0.25);
}
.theme-tooltip {
  background-color: rgb(var(--v-theme-surface)) !important;
  color: rgb(var(--v-theme-on-surface)) !important;
  border: 1px solid rgb(var(--v-theme-outline)) !important;
}
</style>
