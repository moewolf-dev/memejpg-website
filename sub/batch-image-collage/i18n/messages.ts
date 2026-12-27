/**
 * Runtime message trees, derived from the packed catalog.
 *
 * The catalog (`catalog.ts`) is the single place to edit a string: one packed row
 * per locale keeps the frozen JS budget small. This module transposes it into the
 * nested shape vue-i18n needs and keeps the public API unchanged.
 */

import { FIT_LOCALES, expandFitCatalog, type FitLocale } from '../../image-fit-tools/i18n/base.ts'
import { CATALOG } from './catalog.ts'

export type CollageLocale = FitLocale

export const COLLAGE_LOCALES: CollageLocale[] = FIT_LOCALES

export const collageMessages = Object.fromEntries(
  COLLAGE_LOCALES.map((locale) => [locale, expandFitCatalog(CATALOG, locale)]),
) as Record<CollageLocale, Record<string, unknown>>

export default collageMessages
