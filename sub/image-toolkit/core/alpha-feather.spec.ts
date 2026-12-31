import { describe, expect, it } from 'vitest'

import {
  FEATHER_SEMANTICS,
  featherAlphaPixels,
  featherGaussianWeights,
  normalizeFeatherConfig,
} from './alpha-feather'

function pixel(r: number, g: number, b: number, a: number): number[] {
  return [r, g, b, a]
}

describe('alpha-feather core', () => {
  it('smooths only alpha with a normalized separable Gaussian and preserves visible RGB', async () => {
    const weights = featherGaussianWeights(1)
    expect(weights).toHaveLength(3)
    expect(weights[0]).toBeCloseTo(weights[2], 12)
    expect(weights[0] + weights[1] + weights[2]).toBeCloseTo(1, 12)

    const pixels = new Uint8ClampedArray(5 * 5 * 4)
    // Hidden RGB in every transparent pixel must never leak.
    for (let i = 0; i < 25; i += 1) pixels.set(pixel(0, 255, 0, 0), i * 4)
    pixels.set(pixel(255, 100, 0, 255), (2 * 5 + 2) * 4)
    const result = await featherAlphaPixels(pixels, 5, 5, { radius: 1 }, { yieldEvery: async () => {} })
    const alphaAt = (x: number, y: number) => result.data[(y * 5 + x) * 4 + 3]
    const rgbAt = (x: number, y: number) => Array.from(result.data.subarray((y * 5 + x) * 4, (y * 5 + x) * 4 + 3))
    const expected = {
      center: Math.round(255 * weights[1] * weights[1]),
      adjacent: Math.round(255 * weights[1] * weights[0]),
      corner: Math.round(255 * weights[0] * weights[0]),
    }
    expect(alphaAt(2, 2)).toBe(expected.center)
    expect(alphaAt(2, 1)).toBe(expected.adjacent)
    expect(alphaAt(1, 2)).toBe(expected.adjacent)
    expect(alphaAt(1, 1)).toBe(expected.corner)
    expect(alphaAt(0, 0)).toBe(0)
    expect(rgbAt(2, 2)).toEqual([255, 100, 0])
    for (let y = 1; y <= 3; y += 1) {
      for (let x = 1; x <= 3; x += 1) {
        if (x === 2 && y === 2) continue
        expect(rgbAt(x, y), `newly visible ${x},${y} uses propagated source color`).toEqual([255, 100, 0])
      }
    }
    // Transparent pixels outside support clear hidden RGB too.
    expect(rgbAt(0, 0)).toEqual([0, 0, 0])
    expect(alphaAt(4, 4)).toBe(0)
    expect(result).toMatchObject({
      width: 5,
      height: 5,
      radius: 1,
      sigma: 0.5,
      sourceVisiblePixels: 1,
      newlyVisiblePixels: 8,
      clearedTransparentPixels: 0,
      semantics: FEATHER_SEMANTICS,
    })
    expect(result.operations).toBe(25 * (2 * 3 + 4))
  })

  it('uses replicate borders and handles fully transparent images without source colors', async () => {
    const two = new Uint8ClampedArray([...pixel(10, 20, 30, 255), ...pixel(40, 50, 60, 0)])
    const weights = featherGaussianWeights(1)
    const result = await featherAlphaPixels(two, 2, 1, { radius: 1 }, { yieldEvery: async () => {} })
    const expectedFirst = Math.round(255 * (weights[0] + weights[1]))
    const expectedSecond = Math.round(255 * weights[0])
    expect(result.data[3]).toBe(expectedFirst)
    expect(result.data[7]).toBe(expectedSecond)
    expect(Array.from(result.data.subarray(0, 3))).toEqual([10, 20, 30])
    // Newly visible pixel receives propagated source color, never its hidden RGB [40,50,60].
    expect(Array.from(result.data.subarray(4, 7))).toEqual([10, 20, 30])
    expect(result.newlyVisiblePixels).toBe(1)

    const empty = new Uint8ClampedArray(2 * 2 * 4)
    for (let i = 0; i < 4; i += 1) empty.set(pixel(9, 9, 9, 0), i * 4)
    const none = await featherAlphaPixels(empty, 2, 2, { radius: 2 }, { yieldEvery: async () => {} })
    expect(Array.from(none.data)).toEqual(new Array(16).fill(0))
    expect(none.sourceVisiblePixels).toBe(0)
    expect(none.newlyVisiblePixels).toBe(0)
  })

  it('validates config/limits and supports cancellation/yields', async () => {
    const data = new Uint8ClampedArray(4 * 4 * 4)
    expect(normalizeFeatherConfig({ radius: 0 })).toEqual({
      config: { radius: 4 },
      warnings: [{ field: 'radius', reason: 'expected-integer-1-16' }],
    })
    expect(normalizeFeatherConfig({ radius: 17 }).warnings[0].field).toBe('radius')
    await expect(featherAlphaPixels(data, 4, 4, { radius: 0 })).rejects.toMatchObject({ code: 'FEATHER-1001' })
    await expect(featherAlphaPixels(data, 0, 4, { radius: 1 })).rejects.toMatchObject({ code: 'FEATHER-1001' })
    const big = new Uint8ClampedArray(2048 * 1024 * 4)
    await expect(featherAlphaPixels(big, 2048, 1024, { radius: 16 })).rejects.toMatchObject({ code: 'FEATHER-1004' })
    await expect(featherAlphaPixels(data, 4, 4, { radius: 1 }, { shouldCancel: () => true, yieldEvery: async () => {} })).rejects.toMatchObject({ code: 'FEATHER-9001' })
    let yields = 0
    const tall = new Uint8ClampedArray(2 * 40 * 4).fill(200)
    const out = await featherAlphaPixels(tall, 2, 40, { radius: 1 }, { yieldEvery: async () => { yields += 1 } })
    expect(yields).toBeGreaterThan(1)
    expect(out.data.length).toBe(2 * 40 * 4)
  })
})
