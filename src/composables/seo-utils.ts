/**
 * Pure SEO helpers (B-11).
 *
 * Kept separate from `useSEO` so the canonical rules can be unit tested without a
 * router, a DOM or i18n.
 */

/**
 * Query keys that describe a shared collage configuration rather than a
 * document. They must never appear in the canonical URL, or every shared link
 * would become its own indexable page.
 *
 * Mirrors `SHARE_KEYS` in `sub/batch-image-collage/core/url-config.ts`; a unit
 * test asserts the two lists stay identical.
 */
export const SHARE_PARAM_KEYS = [
  'v',
  'l',
  'p',
  'w',
  'h',
  's',
  'n',
  'd',
  'f',
  'g',
  'm',
  'r',
  'b',
  'bc',
  'sh',
  'gu',
  'mu',
  'sa',
  'bg',
  'lp',
  'a',
  'nm',
] as const

/** Only the language switch is meaningful in a canonical URL. */
export const CANONICAL_KEEP_PARAMS = ['lang'] as const

export interface CanonicalInput {
  baseUrl: string
  pathname: string
  search: string
}

/**
 * Builds the canonical URL: no trailing slash (except the root), no tracking
 * parameters, no collage configuration, `lang` preserved for the language
 * variants the site already indexes.
 */
export function canonicalUrl({ baseUrl, pathname, search }: CanonicalInput): string {
  const path = pathname === '/' ? '' : pathname.replace(/\/+$/, '')
  const params = new URLSearchParams(search)

  const kept = new URLSearchParams()
  for (const key of CANONICAL_KEEP_PARAMS) {
    const value = params.get(key)
    if (value !== null && value !== '') kept.set(key, value)
  }

  const query = kept.toString()
  return `${baseUrl}${path}${query === '' ? '' : `?${query}`}`
}

/** Every locale in the shipped site dictionaries (mirrors public/sitemap.xml). */
export const HREFLANG_LOCALES = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const

export interface AlternateLink {
  hreflang: string
  href: string
}

export function alternateLinks(baseUrl: string, pathname: string): AlternateLink[] {
  const path = pathname === '/' ? '' : pathname.replace(/\/+$/, '')
  const links: AlternateLink[] = HREFLANG_LOCALES.map((locale) => ({
    hreflang: locale,
    href: `${baseUrl}${path}?lang=${locale}`,
  }))
  links.push({ hreflang: 'x-default', href: `${baseUrl}${path}` })
  return links
}
