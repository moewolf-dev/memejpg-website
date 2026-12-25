import { describe, expect, it } from 'vitest'

import { makeUniqueName, outputName, sanitiseStem, sourceStem } from './naming'

describe('output names', () => {
  it('removes path separators and control characters', () => {
    expect(sanitiseStem('../a/b:c*?')).toBe('..-a-b-c--')
    expect(sanitiseStem('   ')).toBe('photo')
  })

  it('strips the source extension', () => {
    expect(sourceStem('holiday.photo.JPG')).toBe('holiday.photo')
  })

  it('includes preset and pixel dimensions', () => {
    expect(
      outputName({
        sourceName: 'me.png',
        presetId: 'cn-1-inch',
        width: 295,
        height: 413,
        mime: 'image/png',
      }),
    ).toBe('me-cn-1-inch-295x413.png')
  })

  it('uses .jpg for JPEG mime', () => {
    expect(
      outputName({
        sourceName: 'me.png',
        presetId: 'instagram',
        width: 320,
        height: 320,
        mime: 'image/jpeg',
      }),
    ).toBe('me-instagram-320x320.jpg')
  })

  it('never produces duplicate names inside one batch', () => {
    const used = new Set<string>()
    const options = {
      sourceName: 'same.jpg',
      presetId: 'instagram',
      width: 320,
      height: 320,
      mime: 'image/png' as const,
      used,
    }
    expect(outputName(options)).toBe('same-instagram-320x320.png')
    expect(outputName(options)).toBe('same-instagram-320x320-2.png')
    expect(outputName(options)).toBe('same-instagram-320x320-3.png')
  })

  it('handles case-insensitive collisions', () => {
    const used = new Set(['photo.jpg'])
    expect(makeUniqueName('Photo.jpg', used)).toBe('Photo-2.jpg')
  })
})
