import { describe, expect, it } from 'vitest'

import {
  cropPercentPixels,
  DEFAULT_PERCENT_CROP_CONFIG,
  normalizePercentCropConfig,
  percentCropRect,
} from './percent-crop'

describe('percent-crop', () => {
  it('normalizes percentages, clamps x/y and rejects non-positive sizes', () => {
    expect(normalizePercentCropConfig({ x: 10, y: 20, width: 30, height: 40 })).toEqual({
      config: { x: 10, y: 20, width: 30, height: 40 },
      warnings: [],
    })
    const clamped = normalizePercentCropConfig({ x: -5, y: 120, width: 150, height: 0 })
    expect(clamped.config).toEqual({ x: 0, y: 100, width: 100, height: 0 })
    expect(clamped.warnings.map((warning) => warning.field)).toEqual(['x', 'y', 'width', 'height'])
    expect(normalizePercentCropConfig({ width: 'bad' }).warnings).toEqual([{ field: 'width', reason: 'expected-number' }])
    expect(normalizePercentCropConfig([]).warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
    expect(DEFAULT_PERCENT_CROP_CONFIG).toEqual({ x: 0, y: 0, width: 100, height: 100 })
  })

  it('rounds edges explicitly, enforces 1x1 minimum and clamps to image bounds', () => {
    expect(percentCropRect({ x: 10, y: 20, width: 50, height: 40 }, 100, 50)).toEqual({ x: 10, y: 10, width: 50, height: 20 })
    // 3px wide image: left/right edges Math.round independently, right edge clamped.
    expect(percentCropRect({ x: 50, y: 0, width: 50, height: 100 }, 3, 2)).toEqual({ x: 2, y: 0, width: 1, height: 2 })
    // Tiny percentages collapse to the 1 px minimum at the top-left.
    expect(percentCropRect({ x: 0, y: 0, width: 0.1, height: 0.1 }, 10, 10)).toEqual({ x: 0, y: 0, width: 1, height: 1 })
    // Starting at 100% clamps to the final pixel instead of overflowing.
    expect(percentCropRect({ x: 100, y: 100, width: 25, height: 25 }, 10, 8)).toEqual({ x: 9, y: 7, width: 1, height: 1 })
    expect(() => percentCropRect({ x: 0, y: 0, width: 0, height: 100 }, 10, 10)).toThrow(/positive/)
    expect(() => percentCropRect({ x: 0, y: 0, width: 10, height: 10 }, 0, 10)).toThrow(/dimensions/)
  })

  it('copies exact RGBA pixels and stays identical when the same selection is applied at another display scale', () => {
    const data = new Uint8ClampedArray(4 * 2 * 4)
    for (let index = 0; index < 8; index += 1) {
      data.set([index * 10, index * 20, index * 30, index === 7 ? 0 : 255], index * 4)
    }
    const result = cropPercentPixels(data, 4, 2, { x: 25, y: 50, width: 50, height: 50 })
    expect({ x: result.x, y: result.y, width: result.width, height: result.height }).toEqual({ x: 1, y: 1, width: 2, height: 1 })
    expect(Array.from(result.data)).toEqual([50, 100, 150, 255, 60, 120, 180, 255])
    expect(result.data).not.toBe(data)
    const scaledPreviewSelection = cropPercentPixels(data, 4, 2, { x: 25, y: 50, width: 50, height: 50 })
    expect(Array.from(scaledPreviewSelection.data)).toEqual(Array.from(result.data))
    expect(cropPercentPixels(data, 4, 2, { x: 0, y: 0, width: 100, height: 100 }).width).toBe(4)
    expect(() => cropPercentPixels(new Uint8ClampedArray(4), 2, 2, { x: 0, y: 0, width: 100, height: 100 })).toThrow()
  })
})
