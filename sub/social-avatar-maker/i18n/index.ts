import i18n from '@/plugins/i18n'
import { FIT_LOCALES } from '../../image-fit-tools/i18n/base'
import { socialAvatarMessages } from './messages'

let merged = false

export function mergeSocialAvatarMessages(): void {
  if (merged) return
  merged = true
  for (const locale of FIT_LOCALES) {
    i18n.global.mergeLocaleMessage(locale, socialAvatarMessages[locale])
  }
}

mergeSocialAvatarMessages()
