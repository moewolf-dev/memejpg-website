import { FIT_LOCALES, expandFitCatalog, type FitLocale } from '../../image-fit-tools/i18n/base.ts'
import { DOCUMENT_PHOTO_CATALOG } from './catalog.ts'

export const DOCUMENT_PHOTO_LOCALES: FitLocale[] = FIT_LOCALES

export const documentPhotoMessages = Object.fromEntries(
  FIT_LOCALES.map((locale) => [locale, expandFitCatalog(DOCUMENT_PHOTO_CATALOG, locale)]),
) as Record<FitLocale, Record<string, unknown>>
