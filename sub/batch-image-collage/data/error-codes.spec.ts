import { describe, expect, it } from 'vitest'

import {
  ERROR_DEFINITIONS,
  categoryOf,
  errorsByCategory,
  getError,
  isErrorCode,
} from './error-codes'

describe('error code registry', () => {
  it('has unique codes', () => {
    const codes = ERROR_DEFINITIONS.map((entry) => entry.code)
    expect(new Set(codes).size).toBe(codes.length)
  })

  it('numbers codes by category digit', () => {
    const digits: Record<string, number> = {
      format: 1,
      resource: 2,
      permission: 3,
      'browser-compatibility': 4,
      functional: 5,
      ui: 6,
      automation: 7,
      'test-infrastructure': 8,
      runtime: 9,
    }
    for (const entry of ERROR_DEFINITIONS) {
      const expected = digits[entry.category]
      expect(entry.code.slice(4, 5), entry.code).toBe(String(expected))
      expect(entry.code, entry.code).toMatch(/^COL-[1-9]\d{3}$/)
    }
  })

  it('gives every code an i18n message, an action and a retry flag', () => {
    for (const entry of ERROR_DEFINITIONS) {
      expect(entry.messageKey, entry.code).toMatch(/^collage\.errors\./)
      expect(entry.actionKey, entry.code).toMatch(/^collage\.actions\./)
      expect(typeof entry.retryable, entry.code).toBe('boolean')
      expect(entry.description.length, entry.code).toBeGreaterThan(0)
    }
  })

  it('covers all nine categories', () => {
    const categories = new Set(ERROR_DEFINITIONS.map((entry) => entry.category))
    expect(categories.size).toBe(9)
  })

  it('looks up by code and rejects unknown values', () => {
    expect(getError('COL-2002').category).toBe('resource')
    expect(categoryOf('COL-1003')).toBe('format')
    expect(isErrorCode('COL-9999')).toBe(false)
    expect(() => getError('COL-9999' as never)).toThrow(/unknown error code/)
  })

  it('groups by category', () => {
    expect(errorsByCategory('format').length).toBeGreaterThan(0)
    expect(errorsByCategory('runtime')).toHaveLength(1)
  })

  it('marks permission and resource failures as retryable', () => {
    expect(getError('COL-3001').retryable).toBe(true)
    expect(getError('COL-2001').retryable).toBe(true)
    // A blocked SVG needs a different file, retrying cannot help.
    expect(getError('COL-1003').retryable).toBe(false)
  })
})
