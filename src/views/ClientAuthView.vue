<template>
  <v-container class="fill-height d-flex justify-center align-center">
    <div class="text-center">
      <v-progress-circular indeterminate color="primary" class="mb-4"></v-progress-circular>
      <div class="text-h6">{{ $t('clientAuth.redirecting') }}</div>
      <div class="text-caption text-medium-emphasis">
        {{ $t('clientAuth.wait') }}
      </div>
      <v-btn class="mt-4" color="primary" variant="text" @click="openDeepLinkNow">
        {{ $t('clientAuth.openAgain') }}
      </v-btn>
      <div class="text-caption text-medium-emphasis mt-2">
        <a :href="deepLinkHref">{{ $t('clientAuth.directLink') }}</a>
      </div>
    </div>
  </v-container>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const deepLinkTarget = ref('')

const APP_SCHEME_MAP: Record<string, string> = {
  'memejpg-memeimage-maker-tauri': 'memejpg-memeimage',
  'memejpg-mac-app-tauri': 'memejpgtauri'
}

const setAuthFromQuery = async () => {
  const token = typeof route.query.token === 'string' ? route.query.token : ''
  const refreshToken = typeof route.query.refresh_token === 'string' ? route.query.refresh_token : ''
  const email = typeof route.query.email === 'string' ? route.query.email : ''
  const isVerified = typeof route.query.is_verified === 'string' ? route.query.is_verified : '0'

  if (token && email) {
    userStore.setAuth(token, { id: 'oauth', email, is_verified: isVerified === '1' }, refreshToken)
  }
}

const resolveRedirectTarget = () => {
  const callbackUrl = typeof route.query.callback_url === 'string' ? route.query.callback_url : ''
  const callbackScheme = typeof route.query.callback_scheme === 'string' ? route.query.callback_scheme : ''
  const appId = typeof route.query.app_id === 'string' ? route.query.app_id : ''
  const expectedScheme = APP_SCHEME_MAP[appId] || callbackScheme || 'memejpgtauri'

  if (callbackUrl) {
    const schemeInUrl = callbackUrl.split(':')[0]?.toLowerCase() || ''
    if (!APP_SCHEME_MAP[appId] || schemeInUrl === expectedScheme.toLowerCase()) {
      return callbackUrl
    }

    console.warn('[client-auth] callback_url scheme mismatch, auto-correcting', {
      appId,
      callbackUrl,
      expectedScheme
    })
  }

  return `${expectedScheme}://auth`
}

const launchDeepLink = (target: string) => {
  if (typeof document === 'undefined') {
    window.location.href = target
    return
  }

  const frame = document.createElement('iframe')
  frame.style.display = 'none'
  frame.setAttribute('aria-hidden', 'true')
  frame.src = target
  document.body.appendChild(frame)

  window.setTimeout(() => {
    frame.remove()
  }, 2500)
}

const openDeepLinkNow = () => {
  if (!deepLinkTarget.value) return
  launchDeepLink(deepLinkTarget.value)
}

const handleRedirect = () => {
  const appId = typeof route.query.app_id === 'string' ? route.query.app_id : ''

  if (userStore.token && userStore.user) {
    const params = new URLSearchParams({
      token: userStore.token,
      refresh_token: userStore.refreshToken || '',
      email: userStore.user.email,
      level: '1',
      app_id: appId
    })
    const target = resolveRedirectTarget()
    const separator = target.includes('?') ? '&' : '?'
    const url = `${target}${separator}${params.toString()}`
    deepLinkTarget.value = url
    launchDeepLink(url)
  } else {
    router.replace(`/login?redirect=${encodeURIComponent(route.fullPath)}`)
  }
}

const deepLinkHref = computed(() => deepLinkTarget.value || resolveRedirectTarget())

onMounted(async () => {
  await setAuthFromQuery()
  if (!userStore.isLoggedIn) {
    router.replace(`/login?redirect=${encodeURIComponent(route.fullPath)}`)
    return
  }

  setTimeout(handleRedirect, 1000)
})
</script>
