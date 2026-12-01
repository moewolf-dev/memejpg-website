/**
 * Locale resolution for the site (B-11 follow-up).
 *
 * `public/sitemap.xml` and the `hreflang` links advertise `?lang=xx` variants, so
 * the app must actually honour that parameter. Without this, an indexed `?lang=zh`
 * page would render English, which is worse than not advertising the variant.
 *
 * Precedence: explicit `?lang=` > stored preference > default.
 */

export const SUPPORTED_LOCALES = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const

export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number]

export const DEFAULT_LOCALE: SupportedLocale = 'en'

export function isSupportedLocale(value: unknown): value is SupportedLocale {
  return typeof value === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(value)
}

export interface LocaleStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export const LOCALE_STORAGE_KEY = 'preferred-language'

/** Pure decision: which locale should this page load in? */
export function resolveLocale(search: string, storage: LocaleStorage | null): SupportedLocale {
  const fromUrl = new URLSearchParams(search).get('lang')
  if (isSupportedLocale(fromUrl)) return fromUrl

  try {
    const stored = storage?.getItem(LOCALE_STORAGE_KEY)
    if (isSupportedLocale(stored)) return stored
  } catch {
    // Private mode or blocked storage: fall through to the default.
  }

  return DEFAULT_LOCALE
}

/**
 * BCP-47 tag for `<html lang>` and JSON-LD `inLanguage`.
 *
 * Chinese is the only locale that needs a region subtag for screen readers and
 * search engines to pick the right voice/index; the rest map 1:1. Keeping this in
 * one place stops the document from claiming `en` for Dutch content.
 */
const HTML_LANG: Record<SupportedLocale, string> = {
  en: 'en',
  zh: 'zh-CN',
  ja: 'ja',
  es: 'es',
  nl: 'nl',
  ko: 'ko',
  fr: 'fr',
  de: 'de',
}

export function htmlLangFor(locale: SupportedLocale): string {
  return HTML_LANG[locale] ?? DEFAULT_LOCALE
}
