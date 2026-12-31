import { describe, expect, it } from 'vitest'

import { oilPaintPixels, OIL_SEMANTICS } from './oil-paint'

function pixel(r: number, g: number, b: number, a: number): number[] {
  return [r, g, b, a]
}

describe('oil-paint core', () => {
  it('selects dominant luminance bucket mean, preserves alpha and excludes transparent pixels/hidden RGB', async () => {
    const dark = pixel(10, 20, 30, 255)
    const bright = pixel(255, 150, 0, 255) // luma ~161 -> bucket 1 with intensity 2
    const pixels = new Uint8ClampedArray([
      ...bright, ...bright, ...bright,
      ...bright, ...bright, ...dark,
      ...dark, ...dark, ...dark,
    ])
    const result = await oilPaintPixels(pixels, 3, 3, { radius: 1, intensity: 2 }, { yieldEvery: async () => {} })
    // At center (1,1), 5 bright vs 4 dark -> bright dominant mean.
    expect(Array.from(result.data.subarray((1 * 3 + 1) * 4, (1 * 3 + 1) * 4 + 4))).toEqual([255, 150, 0, 255])
    // Top-left neighborhood has 4 bright vs 1 dark -> bright too.
    expect(Array.from(result.data.subarray(0, 4))).toEqual([255, 150, 0, 255])
    expect(result.alphaPreserved).toBe(true)
    expect(result.semantics).toBe(OIL_SEMANTICS)
    // Transparent hidden RGB must not contribute; semi alpha preserved.
    const hidden = new Uint8ClampedArray([
      ...pixel(255, 150, 0, 200),
      ...pixel(255, 255, 255, 0),
    ])
    const one = await oilPaintPixels(hidden, 2, 1, { radius: 1, intensity: 2 }, { yieldEvery: async () => {} })
    expect(Array.from(one.data.subarray(0, 4))).toEqual([255, 150, 0, 200])
    expect(Array.from(one.data.subarray(4, 8))).toEqual([0, 0, 0, 0])
  })

  it('breaks bucket count ties by lowest bucket and keeps center alpha for every pixel', async () => {
    const pixels = new Uint8ClampedArray([
      ...pixel(10, 20, 30, 255),
      ...pixel(255, 150, 0, 120),
    ])
    const result = await oilPaintPixels(pixels, 2, 1, { radius: 1, intensity: 2 }, { yieldEvery: async () => {} })
    // Tie 1:1 -> bucket 0 (dark) wins for both pixels; alpha remains each center alpha.
    expect(Array.from(result.data.subarray(0, 4))).toEqual([10, 20, 30, 255])
    expect(Array.from(result.data.subarray(4, 8))).toEqual([10, 20, 30, 120])
  })

  it('validates config, complexity limits, cancellation and yields', async () => {
    const data = new Uint8ClampedArray(16).fill(255)
    await expect(oilPaintPixels(data, 2, 2, { radius: 0, intensity: 2 })).rejects.toMatchObject({ code: 'OIL-1001' })
    await expect(oilPaintPixels(data, 2, 2, { radius: 9, intensity: 2 })).rejects.toMatchObject({ code: 'OIL-1001' })
    await expect(oilPaintPixels(data, 2, 2, { radius: 1, intensity: 1 })).rejects.toMatchObject({ code: 'OIL-1001' })
    await expect(oilPaintPixels(data, 2, 2, { radius: 1, intensity: 65 })).rejects.toMatchObject({ code: 'OIL-1001' })
    await expect(oilPaintPixels(new Uint8ClampedArray(0), 0, 1, { radius: 1, intensity: 2 })).rejects.toMatchObject({ code: 'OIL-1001' })
    await expect(oilPaintPixels(data, 2, 2, { radius: 1, intensity: 2 }, { shouldCancel: () => true, yieldEvery: async () => {} })).rejects.toMatchObject({ code: 'OIL-9001' })
    // 500x1000 * (17^2) = 144.5M > 128M complexity limit.
    const big = new Uint8ClampedArray(500 * 1000 * 4)
    await expect(oilPaintPixels(big, 500, 1000, { radius: 8, intensity: 2 })).rejects.toMatchObject({ code: 'OIL-1004' })
    let yields = 0
    const tall = new Uint8ClampedArray(2 * 40 * 4).fill(200)
    const result = await oilPaintPixels(tall, 2, 40, { radius: 1, intensity: 4 }, { yieldEvery: async () => { yields += 1 } })
    expect(yields).toBeGreaterThan(1)
    expect(result.totalPixels).toBe(80)
    expect(result.operations).toBe(80 * 9)
  })
})
