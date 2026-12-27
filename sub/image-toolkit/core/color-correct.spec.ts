import { describe, expect, it } from 'vitest'

import { colorCorrectPixels, DEFAULT_COLOR_CORRECT_CONFIG, normalizeColorCorrectConfig, referenceCorrection, sampleReferenceHex } from './color-correct'

describe('color-correct config', () => {
  it('normalizes the reference hex and warns on invalid fields', () => {
    expect(normalizeColorCorrectConfig({ reference: '#AABBCC' })).toEqual({ config: { reference: '#aabbcc' }, warnings: [] })
    expect(normalizeColorCorrectConfig({ reference: 'red' })).toEqual({
      config: DEFAULT_COLOR_CORRECT_CONFIG,
      warnings: [{ field: 'reference', reason: 'expected-hex-color' }],
    })
    expect(normalizeColorCorrectConfig('bad')).toEqual({
      config: DEFAULT_COLOR_CORRECT_CONFIG,
      warnings: [{ field: 'config', reason: 'expected-object' }],
    })
  })
})

describe('colorCorrectPixels', () => {
  it('keeps neutral references unchanged and preserves alpha exactly', () => {
    const source = new Uint8ClampedArray([255, 0, 0, 64, 12, 34, 56, 128, 255, 255, 255, 0, 7, 8, 9, 255])
    const result = colorCorrectPixels(source, 4, 1, { reference: '#808080' })
    expect(result).toMatchObject({ width: 4, height: 1, reference: '#808080', target: 128, offsets: [0, 0, 0], alphaPreserved: true, totalPixels: 4 })
    expect(Array.from(result.data)).toEqual(Array.from(source))
  })

  it('maps a known cast reference to luma gray with deterministic offsets and clipping', () => {
    // #c89664 (200,150,100): Rec.709 luma = round(157.02) = 157; offsets [-43,+7,+57].
    expect(referenceCorrection('#c89664')).toEqual({ target: 157, offsets: [-43, 7, 57] })
    const source = new Uint8ClampedArray([200, 150, 100, 255, 10, 20, 30, 64, 255, 255, 255, 128])
    const result = colorCorrectPixels(source, 3, 1, { reference: '#c89664' })
    expect(Array.from(result.data)).toEqual([
      157, 157, 157, 255,
      0, 27, 87, 64,
      212, 255, 255, 128,
    ])
  })

  it('handles extreme reference colours without dividing by zero', () => {
    expect(colorCorrectPixels(new Uint8ClampedArray([255, 0, 0, 128]), 1, 1, { reference: '#ff0000' })).toMatchObject({ target: 54, offsets: [-201, 54, 54] })
    expect(Array.from(colorCorrectPixels(new Uint8ClampedArray([255, 0, 0, 128]), 1, 1, { reference: '#ff0000' }).data)).toEqual([54, 54, 54, 128])
    expect(colorCorrectPixels(new Uint8ClampedArray([10, 20, 30, 40]), 1, 1, { reference: '#000000' })).toMatchObject({ target: 0, offsets: [0, 0, 0] })
    expect(Array.from(colorCorrectPixels(new Uint8ClampedArray([10, 20, 30, 40]), 1, 1, { reference: '#000000' }).data)).toEqual([10, 20, 30, 40])
    expect(Array.from(colorCorrectPixels(new Uint8ClampedArray([10, 20, 30, 40]), 1, 1, { reference: '#ffffff' }).data)).toEqual([10, 20, 30, 40])
  })

  it('samples pixels and rejects invalid buffers or coordinates', () => {
    const source = new Uint8ClampedArray([10, 20, 30, 255, 250, 128, 0, 128])
    expect(sampleReferenceHex(source, 2, 1, 0, 0)).toBe('#0a141e')
    expect(sampleReferenceHex(source, 2, 1, 1, 0)).toBe('#fa8000')
    expect(() => sampleReferenceHex(source, 2, 1, 2, 0)).toThrow('invalid pixel buffer')
    expect(() => colorCorrectPixels(new Uint8ClampedArray(3), 2, 1, DEFAULT_COLOR_CORRECT_CONFIG)).toThrow('invalid pixel buffer')
  })
})
