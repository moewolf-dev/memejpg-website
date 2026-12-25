import { FIT_LOCALES, expandFitCatalog, type FitLocale } from './base.ts'
import { IMAGE_FIT_CATALOG } from './catalog.ts'

export const IMAGE_FIT_LOCALES: FitLocale[] = FIT_LOCALES

export const imageFitMessages = Object.fromEntries(
  FIT_LOCALES.map((locale) => [locale, expandFitCatalog(IMAGE_FIT_CATALOG, locale)]),
) as Record<FitLocale, Record<string, unknown>>
