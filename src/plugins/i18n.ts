import { createI18n } from 'vue-i18n'

import { FIT_LOCALES, expandFitCatalog, type FitLocale } from '../../sub/image-fit-tools/i18n/base.ts'
import { SITE_CATALOG } from '../locales/catalog.ts'

/**
 * Site i18n.
 *
 * Copy is stored once in `src/locales/catalog.ts` in compact row format and expanded
 * per locale here. `tests/unit/i18n-site.spec.ts` and `scripts/check-i18n.mjs` enforce
 * key parity, placeholders and non-empty values across all eight locales.
 */
export const messages = Object.fromEntries(
  FIT_LOCALES.map((locale) => [locale, expandFitCatalog(SITE_CATALOG, locale)]),
) as Record<FitLocale, Record<string, unknown>>

export type SiteLocale = FitLocale

const i18n = createI18n({
  legacy: false,
  locale: 'en',
  fallbackLocale: 'en',
})

// The compact runtime expands flat dotted catalogue keys into nested trees. Merge
// them after creation so TypeScript does not recurse into eight full dictionaries.
for (const [locale, tree] of Object.entries(messages)) {
  i18n.global.mergeLocaleMessage(locale, tree as never)
}

export default i18n
