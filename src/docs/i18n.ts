import i18n from '@/plugins/i18n'

import './docs.css'
import { FIT_LOCALES } from '../../sub/image-fit-tools/i18n/base'
import { docsMessages } from './messages'

let merged = false

export function mergeDocsMessages(): void {
  if (merged) return
  merged = true
  for (const locale of FIT_LOCALES) {
    i18n.global.mergeLocaleMessage(locale, docsMessages[locale])
  }
}

mergeDocsMessages()
