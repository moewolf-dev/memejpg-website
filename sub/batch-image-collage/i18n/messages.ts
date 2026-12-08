/**
 * Runtime message trees, derived from the catalog.
 *
 * The catalog (`catalog.ts`) is the single place to edit a string: one row, every
 * locale. This module only transposes it into the nested shape vue-i18n needs, and
 * keeps the original public API (`collageMessages`, `COLLAGE_LOCALES`) so callers,
 * tests and `scripts/check-i18n.mjs` are unaffected.
 */

import { CATALOG, CATALOG_LOCALES, expandCatalog, type CatalogLocale } from './catalog.ts'

export type CollageLocale = CatalogLocale

export const COLLAGE_LOCALES: CollageLocale[] = CATALOG_LOCALES

export const collageMessages = Object.fromEntries(
  COLLAGE_LOCALES.map((locale) => [locale, expandCatalog(CATALOG, locale)]),
) as Record<CollageLocale, Record<string, unknown>>

export default collageMessages
