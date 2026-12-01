import { describe, expect, it } from 'vitest'

import i18n from '@/plugins/i18n'

import { COLLAGE_LOCALES } from './messages'
import { mergeCollageMessages } from './index'

/**
 * The merge is what the app actually relies on: `i18n/index.ts` pushes the tool
 * namespace into the shared instance at import time.
 */
describe('collage namespace merge', () => {
  it('is idempotent', () => {
    expect(() => {
      mergeCollageMessages()
      mergeCollageMessages()
    }).not.toThrow()
  })

  it.each(COLLAGE_LOCALES)('resolves the headline in %s', (locale) => {
    const text = i18n.global.t('collage.title', {}, { locale })
    expect(text).not.toBe('collage.title')
    expect(text.length).toBeGreaterThan(3)
  })

  it('keeps the site-wide namespace untouched', () => {
    // A pre-existing key from the marketing site must still resolve.
    expect(i18n.global.t('nav.home', {}, { locale: 'en' })).not.toBe('nav.home')
  })

  it('resolves an interpolated limit string', () => {
    const text = i18n.global.t('collage.limits.note', { pixels: '16.8' }, { locale: 'de' })
    expect(text).toContain('16.8')
    expect(text).not.toContain('{pixels}')
  })
})
