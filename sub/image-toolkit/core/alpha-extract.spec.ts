import { describe, expect, it } from 'vitest'

import { extractAlphaMask, normalizeAlphaExtractConfig } from './alpha-extract'

describe('alpha-extract', () => {
  it('normalizes the empty config and warns only on non-objects', () => {
    expect(normalizeAlphaExtractConfig({})).toEqual({ config: {}, warnings: [] })
    expect(normalizeAlphaExtractConfig([])).toEqual({ config: {}, warnings: [{ field: 'config', reason: 'expected-object' }] })
  })

  it('writes 0/partial/255 alpha to opaque grayscale and keeps source alpha out of output', () => {
    const source = new Uint8ClampedArray([
      10, 20, 30, 0,
      40, 50, 60, 128,
      70, 80, 90, 255,
      99, 88, 77, 254,
    ])
    const result = extractAlphaMask(source, 4, 1)
    expect(result).toMatchObject({ width: 4, height: 1, transparentPixels: 1, partialPixels: 2, opaquePixels: 1, totalPixels: 4 })
    expect(Array.from(result.data)).toEqual([
      0, 0, 0, 255,
      128, 128, 128, 255,
      255, 255, 255, 255,
      254, 254, 254, 255,
    ])
  })

  it('returns all white for fully opaque/no-alpha pixels and rejects invalid buffers', () => {
    const opaque = extractAlphaMask(new Uint8ClampedArray(8 * 4).fill(255), 2, 2)
    expect(opaque.opaquePixels).toBe(4)
    expect(Array.from(opaque.data)).toEqual(new Array(16).fill(255))
    expect(() => extractAlphaMask(new Uint8ClampedArray(3), 2, 1)).toThrow('invalid pixel buffer')
  })
})
