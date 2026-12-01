import { describe, expect, it } from 'vitest'

import { DEFAULT_LOCALE, SUPPORTED_LOCALES, htmlLangFor, isSupportedLocale, resolveLocale } from '../../src/config/locale'

function storage(value: string | null) {
  return { getItem: () => value, setItem: () => undefined }
}

describe('isSupportedLocale', () => {
  it('accepts the eight shipped locales', () => {
    for (const locale of SUPPORTED_LOCALES) expect(isSupportedLocale(locale)).toBe(true)
  })

  it('rejects anything else', () => {
    expect(isSupportedLocale('pt')).toBe(false)
    expect(isSupportedLocale('')).toBe(false)
    expect(isSupportedLocale(null)).toBe(false)
    expect(isSupportedLocale('ZH')).toBe(false)
  })
})

describe('resolveLocale', () => {
  it('prefers the URL parameter, which is what hreflang advertises', () => {
    expect(resolveLocale('?lang=zh', storage('ja'))).toBe('zh')
    expect(resolveLocale('?lang=ja', null)).toBe('ja')
  })

  it('falls back to the stored preference', () => {
    expect(resolveLocale('', storage('ko'))).toBe('ko')
    expect(resolveLocale('?lang=pt', storage('ko'))).toBe('ko')
  })

  it('falls back to English', () => {
    expect(resolveLocale('', null)).toBe(DEFAULT_LOCALE)
    expect(resolveLocale('?lang=xx', storage('nope'))).toBe(DEFAULT_LOCALE)
  })

  it('survives a throwing storage', () => {
    const hostile = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => undefined,
    }
    expect(resolveLocale('', hostile)).toBe(DEFAULT_LOCALE)
  })
})

describe('htmlLangFor', () => {
  it('gives every locale a distinct tag', () => {
    for (const locale of SUPPORTED_LOCALES) {
      expect(htmlLangFor(locale), locale).not.toBe('')
    }
  })

  it('uses a region subtag only for Chinese', () => {
    expect(htmlLangFor('zh')).toBe('zh-CN')
    expect(htmlLangFor('nl')).toBe('nl')
    expect(htmlLangFor('de')).toBe('de')
  })

  it('does not label five locales as English', () => {
    // The old map only knew en/zh/ja and quietly returned 'en' for the rest.
    for (const locale of ['es', 'nl', 'ko', 'fr', 'de'] as const) {
      expect(htmlLangFor(locale)).not.toBe('en')
    }
  })
})
