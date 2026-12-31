import i18n from '@/plugins/i18n'

import { expandFitCatalog, FIT_LOCALES, type PackedCatalog } from '../../image-fit-tools/i18n/base'

/**
 * Merges one packed toolkit message catalog into all eight site locales.
 * Route views call this with their own small catalog so a tool route never
 * downloads copy for unrelated toolkit tools.
 */
export function mergeToolkitCatalog(catalog: PackedCatalog): void {
  for (const locale of FIT_LOCALES) {
    i18n.global.mergeLocaleMessage(locale, expandFitCatalog(catalog, locale))
  }
}
