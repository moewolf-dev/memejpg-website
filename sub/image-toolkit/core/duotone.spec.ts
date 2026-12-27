import { describe, expect, it } from 'vitest'

import { DEFAULT_DUOTONE_CONFIG, duotonePixels, normalizeDuotoneConfig } from './duotone'

describe('duotone config', () => {
  it('normalizes hex colors and warns on invalid fields', () => {
    expect(normalizeDuotoneConfig({ shadow: '#112233', highlight: 'nope' })).toEqual({
      config: { ...DEFAULT_DUOTONE_CONFIG, shadow: '#112233' },
      warnings: [{ field: 'highlight', reason: 'expected-hex-color' }],
    })
    expect(normalizeDuotoneConfig([])).toEqual({
      config: DEFAULT_DUOTONE_CONFIG,
      warnings: [{ field: 'config', reason: 'expected-object' }],
    })
  })
})

describe('duotonePixels', () => {
  it('maps luma through Oklab endpoints and intermediate colors while preserving alpha', () => {
    const source = new Uint8ClampedArray([
      0, 0, 0, 0,
      128, 128, 128, 128,
      255, 255, 255, 255,
      255, 0, 0, 77,
    ])
    const result = duotonePixels(source, 4, 1, { shadow: '#112233', highlight: '#ffeecc' })
    const pixel = (x: number) => Array.from(result.data.subarray(x * 4, x * 4 + 4))
    expect(result).toMatchObject({ width: 4, height: 1, shadow: '#112233', highlight: '#ffeecc', alphaPreserved: true, totalPixels: 4 })
    expect(pixel(0)).toEqual([17, 34, 51, 0])
    expect(pixel(1)).toEqual([127, 129, 125, 128])
    expect(pixel(2)).toEqual([255, 238, 204, 255])
    // Rec.709 luma of pure red is 54 -> shadow-to-highlight LUT entry 54.
    expect(pixel(3)).toEqual([61, 72, 82, 77])
  })

  it('keeps the default endpoint colors exact and is deterministic', () => {
    const source = new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 128])
    const first = duotonePixels(source, 2, 1, DEFAULT_DUOTONE_CONFIG)
    const second = duotonePixels(source, 2, 1, DEFAULT_DUOTONE_CONFIG)
    expect(Array.from(first.data.subarray(0, 4))).toEqual([27, 27, 58, 255])
    expect(Array.from(first.data.subarray(4, 8))).toEqual([255, 209, 102, 128])
    expect(Array.from(first.data)).toEqual(Array.from(second.data))
  })
})
