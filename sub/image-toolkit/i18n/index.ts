import i18n from '@/plugins/i18n'

import { expandFitCatalog, FIT_LOCALES } from '../../image-fit-tools/i18n/base'
import { TOOLKIT_SHARED_CATALOG } from './shared'

let merged = false

/**
 * Adds the shared `imageToolkit.*` UI/error copy to the site i18n instance once.
 * Tool-specific copy is loaded lazily by each route view from `i18n/tools/*`.
 */
export function mergeImageToolkitMessages(): void {
  if (merged) return
  merged = true
  for (const locale of FIT_LOCALES) {
    i18n.global.mergeLocaleMessage(locale, expandFitCatalog(TOOLKIT_SHARED_CATALOG, locale))
  }
}

mergeImageToolkitMessages()
