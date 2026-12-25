import { FIT_LOCALES, expandFitCatalog, type FitLocale } from '../../sub/image-fit-tools/i18n/base.ts'
import { DOCS_CATALOG } from './catalog.ts'

export const DOCS_LOCALES: FitLocale[] = FIT_LOCALES

export const docsMessages = Object.fromEntries(
  FIT_LOCALES.map((locale) => [locale, expandFitCatalog(DOCS_CATALOG, locale)]),
) as Record<FitLocale, Record<string, unknown>>
