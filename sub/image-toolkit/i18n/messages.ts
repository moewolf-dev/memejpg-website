import { FIT_LOCALES, expandFitCatalog, type FitLocale } from '../../image-fit-tools/i18n/base.ts'
import { IMAGE_TOOLKIT_CATALOG } from './catalog.ts'

export const IMAGE_TOOLKIT_LOCALES: FitLocale[] = FIT_LOCALES

export const imageToolkitMessages = Object.fromEntries(
  FIT_LOCALES.map((locale) => [locale, expandFitCatalog(IMAGE_TOOLKIT_CATALOG, locale)]),
) as Record<FitLocale, Record<string, unknown>>
