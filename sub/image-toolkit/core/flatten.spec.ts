import { describe, expect, it } from 'vitest'

import { DEFAULT_FLATTEN_CONFIG, flattenPixels, normalizeFlattenConfig } from './flatten'

function pixels(list: number[][]): Uint8ClampedArray {
  return new Uint8ClampedArray(list.flat())
}

describe('flatten on solid background', () => {
  it('composites transparent, partial and opaque pixels onto the chosen colour with alpha 255', () => {
    const source = pixels([
      [200, 100, 50, 255],
      [10, 20, 30, 0],
      [200, 100, 50, 128],
      [0, 0, 0, 64],
    ])
    const result = flattenPixels(source, 4, 1, '#ffffff')
    expect(result).toMatchObject({ totalPixels: 4, opaquePixels: 1, transparentPixels: 1, blendedPixels: 2 })
    expect(Array.from(result.data)).toEqual([
      200, 100, 50, 255,
      255, 255, 255, 255,
      227, 177, 152, 255,
      191, 191, 191, 255,
    ])
    for (let index = 3; index < result.data.length; index += 4) expect(result.data[index]).toBe(255)
    const dark = flattenPixels(pixels([[200, 100, 50, 128]]), 1, 1, '#000000')
    expect(Array.from(dark.data)).toEqual([100, 50, 25, 255])
  })

  it('normalizes config and rejects invalid buffers', () => {
    expect(normalizeFlattenConfig(undefined)).toEqual({ config: DEFAULT_FLATTEN_CONFIG, warnings: [] })
    expect(normalizeFlattenConfig({ background: '#ABC', format: 'webp' })).toEqual({
      config: { background: '#ffffff', format: 'png' },
      warnings: [
        { field: 'background', reason: 'expected-hex-color' },
        { field: 'format', reason: 'expected-png-or-jpeg' },
      ],
    })
    expect(normalizeFlattenConfig({ background: '#112233', format: 'jpeg' }).config).toEqual({ background: '#112233', format: 'jpeg' })
    expect(normalizeFlattenConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
    expect(() => flattenPixels(new Uint8ClampedArray(4), 2, 2, '#ffffff')).toThrow()
  })
})
