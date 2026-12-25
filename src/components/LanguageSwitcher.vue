<template>
  <v-menu>
    <template v-slot:activator="{ props }">
      <v-btn v-bind="props" variant="text" color="medium-emphasis" class="mx-2" icon :aria-label="$t('nav.language')">
        <v-icon icon="mdi-translate" />
      </v-btn>
    </template>
    <v-list>
      <v-list-item
        v-for="language in languages"
        :key="language.code"
        @click="changeLanguage(language.code)"
        :class="{ 'v-list-item--active': locale === language.code }"
      >
        <v-list-item-title>
          <v-icon :icon="language.flag" class="me-2"></v-icon>
          {{ language.name }}
        </v-list-item-title>
      </v-list-item>
    </v-list>
  </v-menu>
</template>

<script setup lang="ts">
import { htmlLangFor, type SupportedLocale } from '../config/locale'
import { useI18n } from 'vue-i18n'

const { locale } = useI18n()

const languages = [
  { code: 'en', name: 'English', flag: 'mdi-flag' },
  { code: 'zh', name: '中文', flag: 'mdi-flag' },
  { code: 'ja', name: '日本語', flag: 'mdi-flag' },
  { code: 'es', name: 'Español', flag: 'mdi-flag' },
  { code: 'nl', name: 'Nederlands', flag: 'mdi-flag' },
  { code: 'ko', name: '한국어', flag: 'mdi-flag' },
  { code: 'fr', name: 'Français', flag: 'mdi-flag' },
  { code: 'de', name: 'Deutsch', flag: 'mdi-flag' },
]

const changeLanguage = (langCode: string) => {
  // URL `?lang=` outranks storage when the page next loads. Keep the address in
  // sync so a visitor who arrived through an hreflang URL can switch away and
  // still get the newly chosen language after reload.
  try {
    const url = new URL(window.location.href)
    url.searchParams.set('lang', langCode)
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
  } catch {
    // History writes can fail in sandboxed frames; the live locale still changes.
  }
  try {
    localStorage.setItem('preferred-language', langCode)
  } catch {
    // Storage can be blocked; the URL parameter still preserves the choice.
  }
  // Use the shared mapping: writing the raw code made `lang="zh"` here while main.ts
  // and useSEO wrote `lang="zh-CN"`, so the attribute depended on which code path ran
  // last — and Chromium and Firefox ended up disagreeing on the same page.
  document.documentElement.lang = htmlLangFor(langCode as SupportedLocale)
  locale.value = langCode
}

// 初始化时从localStorage读取语言设置
try {
  const savedLanguage = localStorage.getItem('preferred-language')
  if (savedLanguage && languages.some((lang) => lang.code === savedLanguage)) {
    locale.value = savedLanguage
    document.documentElement.lang = htmlLangFor(savedLanguage as SupportedLocale)
  }
} catch {
  // Private browsing or blocked storage: main.ts already resolved a locale.
}
</script>
