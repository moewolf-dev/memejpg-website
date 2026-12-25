import { describe, expect, it } from 'vitest'

import { SHARE_KEYS } from '../../sub/batch-image-collage/core/url-config'
import { SHARE_PARAM_KEYS, alternateLinks, canonicalUrl } from '../../src/composables/seo-utils'

const BASE = 'https://memejpg.com'

describe('canonicalUrl', () => {
  it('keeps a plain path unchanged', () => {
    expect(canonicalUrl({ baseUrl: BASE, pathname: '/tools/batch-image-collage', search: '' })).toBe(
      `${BASE}/tools/batch-image-collage`,
    )
  })

  it('drops the trailing slash and the root slash', () => {
    expect(canonicalUrl({ baseUrl: BASE, pathname: '/about/', search: '' })).toBe(`${BASE}/about`)
    expect(canonicalUrl({ baseUrl: BASE, pathname: '/', search: '' })).toBe(BASE)
  })

  it('preserves only the language parameter', () => {
    expect(canonicalUrl({ baseUrl: BASE, pathname: '/about', search: '?lang=zh' })).toBe(`${BASE}/about?lang=zh`)
    expect(canonicalUrl({ baseUrl: BASE, pathname: '/about', search: '?lang=zh&utm_source=x&ref=y' })).toBe(
      `${BASE}/about?lang=zh`,
    )
  })

  it('strips every collage share parameter', () => {
    const search =
      '?v=2&l=shape-heart&w=1440&h=2560&p=ig-story&s=0xa3f9c21b&n=3&d=1&f=contain' +
      '&g=5&gu=%25&m=10&mu=%25&r=8&b=2&bc=%23112233&sh=1&sa=0,0,0,0&bg=solid:%23fff&lp=density:4'
    expect(canonicalUrl({ baseUrl: BASE, pathname: '/tools/batch-image-collage', search })).toBe(
      `${BASE}/tools/batch-image-collage`,
    )
  })

  it('keeps unrelated parameters out of the canonical as well', () => {
    expect(canonicalUrl({ baseUrl: BASE, pathname: '/tools', search: '?q=cat&page=2' })).toBe(`${BASE}/tools`)
  })
})

describe('share key parity', () => {
  it('matches the tool’s own share key list exactly', () => {
    // If the tool adds a parameter, this test fails until the SEO list follows.
    expect([...SHARE_PARAM_KEYS].sort()).toEqual([...SHARE_KEYS].sort())
  })
})

describe('alternateLinks', () => {
  it('emits every supported language plus x-default', () => {
    const links = alternateLinks(BASE, '/tools/batch-image-collage')
    expect(links.map((link) => link.hreflang)).toEqual([
      'en',
      'zh',
      'ja',
      'es',
      'nl',
      'ko',
      'fr',
      'de',
      'x-default',
    ])
    expect(links[1].href).toBe(`${BASE}/tools/batch-image-collage?lang=zh`)
    expect(links[8].href).toBe(`${BASE}/tools/batch-image-collage`)
  })

  it('handles the root path', () => {
    const links = alternateLinks(BASE, '/')
    expect(links[0].href).toBe(`${BASE}?lang=en`)
    expect(links[8].href).toBe(BASE)
  })
})
