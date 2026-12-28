export type FitLocale = 'en' | 'zh' | 'ja' | 'es' | 'nl' | 'ko' | 'fr' | 'de'

export const FIT_LOCALES: FitLocale[] = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de']

export interface PackedCatalog {
  keys: string
  values: string
  order?: number[]
}

/** Expands packed dotted keys into the nested tree vue-i18n expects. */
export function expandFitCatalog(catalog: PackedCatalog, locale: FitLocale): Record<string, unknown> {
  const tree: Record<string, unknown> = {}
  const localeIndex = FIT_LOCALES.indexOf(locale)
  const row = catalog.order ? catalog.order.indexOf(localeIndex) : localeIndex
  const values = catalog.values.split('\u001d')[row].split('\u001f')
  catalog.keys.split('\u001e').forEach((path, index) => {
    const segments = path.split('.')
    let node = tree
    for (const segment of segments.slice(0, -1)) {
      const next = node[segment]
      if (typeof next !== 'object' || next === null) node[segment] = {}
      node = node[segment] as Record<string, unknown>
    }
    node[segments[segments.length - 1]] = values[index] ?? ''
  })
  return tree
}
