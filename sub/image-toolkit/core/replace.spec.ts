import { describe, expect, it } from 'vitest'

import { colorDistance, normalizeReplaceConfig, replaceColorPixels, toleranceThreshold } from './replace'

function pixel(data: Uint8ClampedArray, index: number): number[] {
  return Array.from(data.slice(index * 4, index * 4 + 4))
}

describe('colour replacement with tolerance', () => {
  it('normalizes configuration and clamps tolerance', () => {
    expect(normalizeReplaceConfig(undefined)).toEqual({
      config: { target: '#ff0000', replacement: '#00ff00', tolerance: 10 },
      warnings: [],
    })
    expect(normalizeReplaceConfig({ target: '#AABBCC', replacement: '#123456', tolerance: 120 })).toEqual({
      config: { target: '#aabbcc', replacement: '#123456', tolerance: 100 },
      warnings: [{ field: 'tolerance', reason: 'clamped-0-100' }],
    })
    expect(normalizeReplaceConfig({ target: 'red', replacement: '#fff', tolerance: 'x' }).warnings).toEqual([
      { field: 'target', reason: 'expected-hex-color' },
      { field: 'replacement', reason: 'expected-hex-color' },
      { field: 'tolerance', reason: 'expected-number' },
    ])
    expect(normalizeReplaceConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
  })

  it('uses a Euclidean sRGB threshold and selects only pixels within tolerance', () => {
    expect(toleranceThreshold(0)).toBe(0)
    expect(toleranceThreshold(10)).toBeCloseTo(44.167, 2)
    expect(colorDistance(255, 0, 30, [255, 0, 0])).toBeCloseTo(30, 5)
    const source = new Uint8ClampedArray([
      255, 0, 0, 255, // exact target -> selected
      255, 0, 30, 255, // distance 30 <= 44.17 -> selected
      255, 0, 44, 255, // distance 44 <= threshold -> selected
      255, 0, 45, 255, // distance 45 > threshold -> untouched
      0, 0, 255, 255, // far away -> untouched
      240, 20, 0, 255, // distance 25 -> selected
    ])
    const result = replaceColorPixels(source, 3, 2, { target: '#ff0000', replacement: '#00ff00', tolerance: 10 })
    expect(source[0]).toBe(255) // original buffer is not mutated
    expect(result.replaced).toBe(4)
    expect(result.total).toBe(6)
    expect(pixel(result.data, 0)).toEqual([0, 255, 0, 255])
    expect(pixel(result.data, 1)).toEqual([0, 255, 0, 255])
    expect(pixel(result.data, 2)).toEqual([0, 255, 0, 255])
    expect(pixel(result.data, 3)).toEqual([255, 0, 45, 255])
    expect(pixel(result.data, 4)).toEqual([0, 0, 255, 255])
    expect(pixel(result.data, 5)).toEqual([0, 255, 0, 255])
  })

  it('preserves alpha and skips fully transparent pixels', () => {
    const source = new Uint8ClampedArray([
      255, 0, 0, 128, // semi-transparent selected -> RGB replaced, alpha kept
      255, 0, 0, 0, // fully transparent -> skipped entirely
      10, 20, 30, 77, // unselected -> alpha and RGB unchanged
    ])
    const result = replaceColorPixels(source, 3, 1, { target: '#ff0000', replacement: '#0000ff', tolerance: 0 })
    expect(result.replaced).toBe(1)
    expect(pixel(result.data, 0)).toEqual([0, 0, 255, 128])
    expect(pixel(result.data, 1)).toEqual([255, 0, 0, 0])
    expect(pixel(result.data, 2)).toEqual([10, 20, 30, 77])
  })

  it('tolerance 100 replaces every non-transparent pixel and rejects invalid buffers', () => {
    const source = new Uint8ClampedArray([1, 2, 3, 255, 250, 251, 252, 0])
    const result = replaceColorPixels(source, 2, 1, { target: '#000000', replacement: '#ffffff', tolerance: 100 })
    expect(result.replaced).toBe(1)
    expect(pixel(result.data, 0)).toEqual([255, 255, 255, 255])
    expect(pixel(result.data, 1)).toEqual([250, 251, 252, 0])
    expect(() => replaceColorPixels(new Uint8ClampedArray(4), 2, 2, { target: '#000000', replacement: '#ffffff', tolerance: 0 })).toThrow(
      'invalid pixel buffer',
    )
  })
})
