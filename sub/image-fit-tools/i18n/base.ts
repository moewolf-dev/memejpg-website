export type FitLocale = 'en' | 'zh' | 'ja' | 'es' | 'nl' | 'ko' | 'fr' | 'de'

export const FIT_LOCALES: FitLocale[] = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de']

export type FitCatalogRow = Record<FitLocale, string>
export type FitCatalog = Record<string, FitCatalogRow>

export function row(
  en: string,
  zh: string,
  ja: string,
  es: string,
  nl: string,
  ko: string,
  fr: string,
  de: string,
): FitCatalogRow {
  return { en, zh, ja, es, nl, ko, fr, de }
}

/** Expands flat dotted keys into the nested tree vue-i18n expects. */
export function expandFitCatalog(catalog: FitCatalog, locale: FitLocale): Record<string, unknown> {
  const tree: Record<string, unknown> = {}
  for (const [path, values] of Object.entries(catalog)) {
    const segments = path.split('.')
    let node = tree
    for (const segment of segments.slice(0, -1)) {
      const next = node[segment]
      if (typeof next !== 'object' || next === null) node[segment] = {}
      node = node[segment] as Record<string, unknown>
    }
    node[segments[segments.length - 1]] = values[locale]
  }
  return tree
}
