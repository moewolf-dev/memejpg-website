import { describe, expect, it } from 'vitest'

import { createI18n, useI18n } from '../../src/i18n/runtime'

describe('compact i18n runtime', () => {
  const i18n = createI18n({
    locale: 'en',
    fallbackLocale: 'en',
    messages: {
      en: { nav: { home: 'Home', greet: 'Hi {name}', only: 'Only English' } },
      zh: { nav: { home: '首页', greet: '你好 {name}' } },
    },
  })

  it('translates nested keys, interpolates params and falls back to English', () => {
    const { t, te, locale } = useI18n()
    expect(t('nav.home')).toBe('Home')
    expect(t('nav.greet', { name: 'Ana' })).toBe('Hi Ana')
    locale.value = 'zh'
    expect(t('nav.home')).toBe('首页')
    expect(t('nav.greet', { name: 'Ana' })).toBe('你好 Ana')
    expect(t('nav.only')).toBe('Only English')
    expect(t('missing.key')).toBe('missing.key')
    expect(t('nav.home', {}, { locale: 'en' })).toBe('Home')
    expect(te('nav.home')).toBe(true)
    expect(te('missing.key')).toBe(false)
  })

  it('merges locale messages and exposes the shared locale ref', () => {
    i18n.global.mergeLocaleMessage('zh', { extra: { label: '附加 {count}' } })
    expect(i18n.global.locale.value).toBe('zh')
    expect(i18n.global.t('extra.label', { count: 2 })).toBe('附加 2')
    i18n.global.locale.value = 'en'
    expect(i18n.global.te('extra.label')).toBe(false)
  })
})
