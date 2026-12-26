import { describe, expect, it } from 'vitest'

import {
  DEFAULT_PIXEL_NEAREST_CONFIG,
  MAX_PIXEL_FACTOR,
  MAX_PIXEL_OUTPUT_EDGE,
  MAX_PIXEL_OUTPUT_PIXELS,
  MIN_PIXEL_FACTOR,
  nearestUpscale,
  normalizePixelNearestConfig,
} from './pixel-nearest'

function pixels(list: number[][]): Uint8ClampedArray {
  return new Uint8ClampedArray(list.flat())
}

describe('nearest-neighbor pixel upscale', () => {
  it('copies every pixel into an exact integer block and preserves alpha', () => {
    const source = pixels([
      [200, 100, 50, 255],
      [10, 20, 30, 128],
      [0, 255, 0, 0],
      [255, 255, 255, 64],
    ])
    const result = nearestUpscale(source, 2, 2, 3)
    expect(result.width).toBe(6)
    expect(result.height).toBe(6)
    const expected = [
      [200, 100, 50, 255], [10, 20, 30, 128],
      [0, 255, 0, 0], [255, 255, 255, 64],
    ]
    for (let y = 0; y < 6; y += 1) {
      for (let x = 0; x < 6; x += 1) {
        const src = expected[Math.floor(y / 3) * 2 + Math.floor(x / 3)]
        const at = (y * 6 + x) * 4
        expect(Array.from(result.data.slice(at, at + 4))).toEqual(src)
      }
    }
    const single = nearestUpscale(pixels([[1, 2, 3, 4]]), 1, 1, 2)
    expect(Array.from(single.data)).toEqual([1, 2, 3, 4, 1, 2, 3, 4, 1, 2, 3, 4, 1, 2, 3, 4])
  })

  it('normalizes integer factor limits and rejects invalid buffers', () => {
    expect(normalizePixelNearestConfig(undefined)).toEqual({ config: DEFAULT_PIXEL_NEAREST_CONFIG, warnings: [] })
    expect(normalizePixelNearestConfig({ factor: 8 })).toEqual({ config: { factor: 8 }, warnings: [] })
    const clamped = normalizePixelNearestConfig({ factor: 99 })
    expect(clamped.config.factor).toBe(MAX_PIXEL_FACTOR)
    expect(clamped.warnings).toEqual([{ field: 'factor', reason: `clamped-${MIN_PIXEL_FACTOR}-${MAX_PIXEL_FACTOR}` }])
    expect(normalizePixelNearestConfig({ factor: 1 }).config.factor).toBe(MIN_PIXEL_FACTOR)
    expect(normalizePixelNearestConfig({ factor: 'x' }).warnings).toEqual([{ field: 'factor', reason: 'expected-number' }])
    expect(normalizePixelNearestConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
    expect(() => nearestUpscale(new Uint8ClampedArray(4), 2, 2, 2)).toThrow()
    expect(MAX_PIXEL_OUTPUT_EDGE).toBe(8192)
    expect(MAX_PIXEL_OUTPUT_PIXELS).toBe(16_777_216)
  })
})
