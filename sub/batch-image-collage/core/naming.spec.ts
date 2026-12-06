import { describe, expect, it } from 'vitest'

import { DEFAULT_NAMING_PATTERN, formatFileName, sanitiseFileName, validatePattern } from './naming'

const context = {
  job: 'job-abc',
  index: 3,
  total: 12,
  width: 1080,
  height: 1350,
  preset: 'ig-feed',
  layout: 'free-grid',
  date: new Date('2026-12-06T10:00:00Z'),
  extension: 'png',
}

describe('filename template', () => {
  it('renders every documented placeholder', () => {
    const name = formatFileName('{date}_{preset}_{layout}_{index}-of-{total}_{width}x{height}', context)
    expect(name).toBe('2026-12-06_ig-feed_free-grid_003-of-012_1080x1350.png')
  })

  it('zero-pads the index and keeps the extension single', () => {
    expect(formatFileName('{index}', { ...context, index: 7 })).toBe('007.png')
    expect(formatFileName('shot.{ext}', context)).toBe('shot.png')
  })

  it('drops unknown placeholders instead of leaving braces in the name', () => {
    expect(formatFileName('a{nope}b', context)).toBe('ab.png')
  })

  it('falls back to the default stem when the pattern renders empty', () => {
    // A template that renders to nothing at all still gets a usable name.
    expect(formatFileName('{preset}', { ...context, preset: undefined })).toBe('memejpg-collage-003.png')
    // A blank template uses the default pattern, rendered with this context.
    expect(formatFileName('   ', context)).toBe('ig-feed-free-grid-003-1080x1350.png')
  })

  it('sanitises characters a filesystem would reject', () => {
    expect(sanitiseFileName('a/b\\c:d*e?f"g<h>i|j')).toBe('a-b-c-d-e-f-g-h-i-j')
    expect(sanitiseFileName('  spaced  name ')).toBe('spaced-name')
    expect(sanitiseFileName('.hidden')).toBe('hidden')
    expect(sanitiseFileName('trailing...')).toBe('trailing')
  })

  it('bounds the length so a pathological template cannot break a filesystem', () => {
    const name = formatFileName('x'.repeat(400), context)
    expect(name.length).toBeLessThanOrEqual(124)
    expect(name.endsWith('.png')).toBe(true)
  })

  it('uses a sensible default', () => {
    expect(DEFAULT_NAMING_PATTERN).toContain('{index}')
    expect(formatFileName(DEFAULT_NAMING_PATTERN, { ...context, index: 1 })).toBe('ig-feed-free-grid-001-1080x1350.png')
  })
})

describe('pattern validation', () => {
  it('accepts documented placeholders', () => {
    expect(validatePattern('{date}-{index}-{width}x{height}')).toEqual({ ok: true, unknown: [] })
  })

  it('reports unknown placeholders', () => {
    expect(validatePattern('{date}-{nope}')).toEqual({ ok: false, unknown: ['nope'] })
  })

  it('rejects an empty pattern', () => {
    expect(validatePattern('   ').ok).toBe(false)
  })
})
