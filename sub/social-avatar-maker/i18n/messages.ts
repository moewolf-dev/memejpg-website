import { FIT_LOCALES, expandFitCatalog, type FitLocale } from '../../image-fit-tools/i18n/base.ts'
import { SOCIAL_AVATAR_CATALOG } from './catalog.ts'

export const SOCIAL_AVATAR_LOCALES: FitLocale[] = FIT_LOCALES

export const socialAvatarMessages = Object.fromEntries(
  FIT_LOCALES.map((locale) => [locale, expandFitCatalog(SOCIAL_AVATAR_CATALOG, locale)]),
) as Record<FitLocale, Record<string, unknown>>
