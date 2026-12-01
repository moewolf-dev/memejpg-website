/**
 * Merges the tool's own `collage.*` namespace into the shared i18n instance.
 *
 * Keeping the data in `messages.ts` (no imports) lets the CI checker load it in
 * plain Node, while this module performs the Vue-specific merge exactly once.
 */

import i18n from '@/plugins/i18n'

import { COLLAGE_LOCALES, collageMessages, type CollageLocale } from './messages'

export type { CollageLocale }
export { COLLAGE_LOCALES, collageMessages }

let merged = false

/** Idempotent: safe to import from several entry points. */
export function mergeCollageMessages(): void {
  if (merged) return
  merged = true
  for (const locale of COLLAGE_LOCALES) {
    i18n.global.mergeLocaleMessage(locale, collageMessages[locale])
  }
}

mergeCollageMessages()

export default collageMessages
