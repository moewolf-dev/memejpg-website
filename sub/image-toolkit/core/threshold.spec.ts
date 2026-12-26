import { describe, expect, it } from 'vitest'

import { DEFAULT_THRESHOLD_CONFIG, normalizeThresholdConfig, otsuThreshold, thresholdPixels } from './threshold'

function pixels(list: number[][]): Uint8ClampedArray {
  return new Uint8ClampedArray(list.flat())
}

describe('black and white threshold', () => {
  it('produces true binary pixels with manual threshold and preserves alpha', () => {
    const source = pixels([
      [0, 0, 0, 255],
      [128, 128, 128, 255],
      [129, 129, 129, 255],
      [255, 255, 255, 255],
      [200, 200, 200, 128],
      [10, 20, 30, 0],
    ])
    const result = thresholdPixels(source, 6, 1, { mode: 'manual', threshold: 128 })
    expect(result).toMatchObject({
      mode: 'manual',
      threshold: 128,
      blackPixels: 2,
      whitePixels: 3,
      transparentPixels: 1,
      partialPixels: 1,
      opaquePixels: 4,
      totalPixels: 6,
    })
    expect(Array.from(result.data)).toEqual([
      0, 0, 0, 255,
      0, 0, 0, 255,
      255, 255, 255, 255,
      255, 255, 255, 255,
      255, 255, 255, 128,
      0, 0, 0, 0,
    ])
    for (let index = 0; index < result.data.length; index += 4) {
      expect([0, 255]).toContain(result.data[index])
      expect(result.data[index]).toBe(result.data[index + 1])
      expect(result.data[index]).toBe(result.data[index + 2])
    }
  })

  it('computes an explainable Otsu threshold and excludes transparent pixels', () => {
    const bimodal = pixels([
      [10, 10, 10, 255], [10, 10, 10, 255], [10, 10, 10, 255],
      [200, 200, 200, 255], [200, 200, 200, 255], [200, 200, 200, 255],
      [0, 0, 0, 0],
    ])
    expect(otsuThreshold(bimodal, 7, 1)).toBe(10)
    const result = thresholdPixels(bimodal, 7, 1, { mode: 'otsu', threshold: 1 })
    expect(result).toMatchObject({ mode: 'otsu', threshold: 10, blackPixels: 3, whitePixels: 3, transparentPixels: 1 })
    expect(Array.from(result.data.slice(0, 4))).toEqual([0, 0, 0, 255])
    expect(Array.from(result.data.slice(12, 16))).toEqual([255, 255, 255, 255])
    expect(Array.from(result.data.slice(24, 28))).toEqual([0, 0, 0, 0])
    expect(otsuThreshold(pixels([[0, 0, 0, 0]]), 1, 1)).toBe(128)
  })

  it('normalizes config and rejects invalid buffers', () => {
    expect(normalizeThresholdConfig(undefined)).toEqual({ config: DEFAULT_THRESHOLD_CONFIG, warnings: [] })
    expect(normalizeThresholdConfig({ mode: 'adaptive', threshold: 999 })).toEqual({
      config: { mode: 'manual', threshold: 255 },
      warnings: [
        { field: 'mode', reason: 'expected-manual-or-otsu' },
        { field: 'threshold', reason: 'clamped-0-255' },
      ],
    })
    expect(normalizeThresholdConfig({ mode: 'otsu', threshold: -5 }).config).toEqual({ mode: 'otsu', threshold: 0 })
    expect(normalizeThresholdConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
    expect(() => thresholdPixels(new Uint8ClampedArray(4), 2, 2, DEFAULT_THRESHOLD_CONFIG)).toThrow()
  })
})
