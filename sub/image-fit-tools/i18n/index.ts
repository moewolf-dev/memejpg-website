import i18n from '@/plugins/i18n'

import { FIT_LOCALES } from './base'
import { imageFitMessages } from './messages'

let merged = false

/** Adds the shared `imageFit.*` namespace to the main site i18n instance once. */
export function mergeImageFitMessages(): void {
  if (merged) return
  merged = true
  for (const locale of FIT_LOCALES) {
    i18n.global.mergeLocaleMessage(locale, imageFitMessages[locale])
  }
}

mergeImageFitMessages()

export { FIT_LOCALES, imageFitMessages }
