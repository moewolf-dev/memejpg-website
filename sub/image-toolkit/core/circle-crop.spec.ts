import { describe, expect, it } from 'vitest'

import { circleCropPixels, DEFAULT_CIRCLE_CROP_CONFIG, normalizeCircleCropConfig } from './circle-crop'

function pixels(list: number[][]): Uint8ClampedArray {
  return new Uint8ClampedArray(list.flat())
}

describe('circle and rounded crop', () => {
  it('crops a square with a true transparent circle mask and anti-aliased edges', () => {
    const source = pixels(Array.from({ length: 64 }, () => [200, 100, 50, 255]))
    const result = circleCropPixels(source, 8, 8, { ...DEFAULT_CIRCLE_CROP_CONFIG, shape: 'circle' })
    expect(result).toMatchObject({ side: 8, width: 8, height: 8, offsetX: 0, offsetY: 0, radiusPx: 4, totalPixels: 64 })
    expect(Array.from(result.data.slice(0, 4))).toEqual([0, 0, 0, 0])
    expect(Array.from(result.data.slice((3 * 8 + 3) * 4, (3 * 8 + 3) * 4 + 4))).toEqual([200, 100, 50, 255])
    expect(result.transparentPixels).toBeGreaterThan(0)
    expect(result.opaquePixels).toBeGreaterThan(0)
    expect(result.transparentPixels + result.opaquePixels + result.partialPixels).toBe(64)
    expect(result.partialPixels).toBe(0)
    for (let index = 3; index < result.data.length; index += 4) expect(result.data[index]).toBeLessThanOrEqual(255)
  })

  it('supports rounded corners, explicit crop offsets and source alpha', () => {
    const square = circleCropPixels(pixels(Array.from({ length: 16 }, () => [10, 20, 30, 255])), 4, 4, {
      shape: 'rounded',
      radius: 0,
      offsetX: 0,
      offsetY: 0,
    })
    expect(square.opaquePixels).toBe(16)
    expect(square.transparentPixels).toBe(0)
    const rounded = circleCropPixels(pixels(Array.from({ length: 256 }, () => [10, 20, 30, 255])), 16, 16, {
      shape: 'rounded',
      radius: 25,
      offsetX: 0,
      offsetY: 0,
    })
    expect(Array.from(rounded.data.slice(0, 4))).toEqual([0, 0, 0, 0])
    expect(rounded.opaquePixels).toBeGreaterThan(0)
    expect(rounded.transparentPixels).toBeGreaterThan(0)

    const wide = pixels([
      [255, 0, 0, 255], [0, 255, 0, 255], [0, 0, 255, 255], [255, 255, 0, 255],
      [255, 0, 0, 255], [0, 255, 0, 255], [0, 0, 255, 255], [255, 255, 0, 255],
    ])
    const right = circleCropPixels(wide, 4, 2, { shape: 'rounded', radius: 0, offsetX: 99, offsetY: 99 })
    expect(right).toMatchObject({ side: 2, offsetX: 2, offsetY: 0 })
    expect(Array.from(right.data.slice(0, 4))).toEqual([0, 0, 255, 255])
    expect(Array.from(right.data.slice(4, 8))).toEqual([255, 255, 0, 255])

    const partial = circleCropPixels(pixels([[200, 100, 50, 128]]), 1, 1, { shape: 'rounded', radius: 0, offsetX: 0, offsetY: 0 })
    expect(Array.from(partial.data)).toEqual([200, 100, 50, 128])
  })

  it('normalizes config and rejects invalid buffers', () => {
    expect(normalizeCircleCropConfig(undefined)).toEqual({ config: DEFAULT_CIRCLE_CROP_CONFIG, warnings: [] })
    expect(normalizeCircleCropConfig({ shape: 'oval', radius: 99, offsetX: -2, offsetY: 1.4 })).toEqual({
      config: { shape: 'circle', radius: 50, offsetX: 0, offsetY: 1 },
      warnings: [
        { field: 'shape', reason: 'expected-circle-or-rounded' },
        { field: 'radius', reason: 'clamped-0-50' },
        { field: 'offsetX', reason: 'clamped-0-100' },
        { field: 'offsetY', reason: 'clamped-0-100' },
      ],
    })
    expect(normalizeCircleCropConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
    expect(() => circleCropPixels(new Uint8ClampedArray(4), 2, 2, DEFAULT_CIRCLE_CROP_CONFIG)).toThrow()
  })
})
