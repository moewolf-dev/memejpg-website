import { describe, expect, it } from 'vitest'

import { FIT_LOCALES, expandFitCatalog, type FitLocale } from '../../sub/image-fit-tools/i18n/base'
import { CATALOG } from '../../sub/batch-image-collage/i18n/catalog'
import { collageMessages } from '../../sub/batch-image-collage/i18n/messages'
import { COLLAGE_KEYS } from '../../sub/batch-image-collage/i18n/keys'
import { COLLAGE_LOCALE_VALUES as EN_VALUES } from '../../sub/batch-image-collage/i18n/locales/en'
import { COLLAGE_LOCALE_VALUES_BY_LOCALE as ZH_JA_VALUES } from '../../sub/batch-image-collage/i18n/locales/zh-ja'
import { COLLAGE_LOCALE_VALUES_BY_LOCALE as ES_FR_VALUES } from '../../sub/batch-image-collage/i18n/locales/es-fr'
import { COLLAGE_LOCALE_VALUES_BY_LOCALE as DE_NL_VALUES } from '../../sub/batch-image-collage/i18n/locales/de-nl'
import { COLLAGE_LOCALE_VALUES_BY_LOCALE as KO_VALUES } from '../../sub/batch-image-collage/i18n/locales/ko'

const splitValues: Record<FitLocale, string> = {
  en: EN_VALUES,
  zh: ZH_JA_VALUES.zh!,
  ja: ZH_JA_VALUES.ja!,
  es: ES_FR_VALUES.es!,
  fr: ES_FR_VALUES.fr!,
  de: DE_NL_VALUES.de!,
  nl: DE_NL_VALUES.nl!,
  ko: KO_VALUES.ko!,
}

describe('collage per-locale i18n split', () => {
  it('keeps the full packed catalog keys identical to the shared split keys', () => {
    expect(COLLAGE_KEYS).toBe(CATALOG.keys)
    expect(COLLAGE_KEYS.split(']')).toHaveLength(214)
  })

  it('keeps every locale value identical to the full eight-locale catalog row', () => {
    const rows = CATALOG.values.split('|')
    for (const locale of FIT_LOCALES) {
      const localeIndex = FIT_LOCALES.indexOf(locale)
      const rowIndex = CATALOG.order ? CATALOG.order.indexOf(localeIndex) : localeIndex
      expect(splitValues[locale], `${locale} values`).toBe(rows[rowIndex])
    }
  })

  it('expands every split locale into the same message tree as the legacy full catalog', () => {
    for (const locale of FIT_LOCALES) {
      const expanded = expandFitCatalog({ keys: COLLAGE_KEYS, values: splitValues[locale] }, 'en')
      expect(expanded, locale).toEqual(collageMessages[locale])
    }
  })
})
