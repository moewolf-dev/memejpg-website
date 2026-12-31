/**
 * Collage copy loader.
 *
 * The route loads English synchronously so the default first screen never waits;
 * the other seven locales are bundled into four on-demand group chunks (zh/ja,
 * es/fr, de/nl, ko) that load for an initial `?lang=` or a language switch. The
 * service-worker collage precache includes those four chunks, so switching
 * language offline still works after one visit. `messages.ts`/`catalog.ts`
 * remain the full validation source for tests and the i18n parity gate, but are
 * not imported by the app route.
 */
import { ref, watch } from 'vue'

import i18n from '@/plugins/i18n'
import type { FitLocale } from '../../image-fit-tools/i18n/base'
import { COLLAGE_KEYS } from './keys'
import { COLLAGE_LOCALE_VALUES as ENGLISH_VALUES } from './locales/en'

type LocaleGroupModule = {
  COLLAGE_LOCALE_VALUES_BY_LOCALE: Partial<Record<FitLocale, string>>
}

const FIT_LOCALE_CODES: FitLocale[] = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de']

const LOADERS: Partial<Record<FitLocale, () => Promise<LocaleGroupModule>>> = {
  zh: () => import('./locales/zh-ja'),
  ja: () => import('./locales/zh-ja'),
  es: () => import('./locales/es-fr'),
  fr: () => import('./locales/es-fr'),
  de: () => import('./locales/de-nl'),
  nl: () => import('./locales/de-nl'),
  ko: () => import('./locales/ko'),
}

const merged = new Set<FitLocale>()

function isFitLocale(value: string): value is FitLocale {
  return (FIT_LOCALE_CODES as string[]).includes(value)
}

function currentLocaleCode(): FitLocale {
  const raw = String(i18n.global.locale.value)
  return isFitLocale(raw) ? raw : 'en'
}

function expandLocale(values: string): Record<string, unknown> {
  const tree: Record<string, unknown> = {}
  const valuesList = values.split('[')
  COLLAGE_KEYS.split(']').forEach((path, index) => {
    const segments = path.split('.')
    let node = tree
    for (const segment of segments.slice(0, -1)) {
      const next = node[segment]
      if (typeof next !== 'object' || next === null) node[segment] = {}
      node = node[segment] as Record<string, unknown>
    }
    node[segments[segments.length - 1]] = valuesList[index] ?? ''
  })
  return tree
}

function merge(locale: FitLocale, values: string): void {
  if (merged.has(locale)) return
  merged.add(locale)
  i18n.global.mergeLocaleMessage(locale, expandLocale(values))
}

merge('en', ENGLISH_VALUES)

export async function ensureCollageLocale(locale: string): Promise<void> {
  if (locale === 'en' || !isFitLocale(locale) || merged.has(locale)) return
  const loader = LOADERS[locale]
  if (!loader) return
  try {
    const module = await loader()
    const values = module.COLLAGE_LOCALE_VALUES_BY_LOCALE[locale]
    if (typeof values === 'string') merge(locale, values)
  } catch {
    // Keep the English fallback if an optional locale group cannot load.
  }
}

const initialLocale = currentLocaleCode()
export const collageLocaleReady = ref(initialLocale === 'en')
if (initialLocale !== 'en') {
  void ensureCollageLocale(initialLocale).finally(() => {
    collageLocaleReady.value = true
  })
}

watch(
  () => i18n.global.locale.value,
  (next) => {
    void ensureCollageLocale(String(next))
  },
)
