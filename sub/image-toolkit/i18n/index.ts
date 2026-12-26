import i18n from '@/plugins/i18n'

import { FIT_LOCALES } from '../../image-fit-tools/i18n/base'
import { IMAGE_TOOLKIT_LOCALES, imageToolkitMessages } from './messages'

let merged = false

/** Adds the shared imageToolkit.* namespace plus tool namespaces to the site i18n instance once. */
export function mergeImageToolkitMessages(): void {
  if (merged) return
  merged = true
  for (const locale of FIT_LOCALES) {
    i18n.global.mergeLocaleMessage(locale, imageToolkitMessages[locale])
  }
}

mergeImageToolkitMessages()

export { IMAGE_TOOLKIT_LOCALES, imageToolkitMessages }
