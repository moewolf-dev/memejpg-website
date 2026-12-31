import { describe, expect, it } from 'vitest'

import { posterizeChannel, posterizePixels, POSTERIZE_SEMANTICS } from './posterize'

describe('posterize core', () => {
  it('snaps each RGB channel independently to nearest of 2..8 evenly spaced levels', async () => {
    expect([0, 63, 64, 127, 128, 191, 192, 255].map((v) => posterizeChannel(v, 2))).toEqual([0, 0, 0, 0, 255, 255, 255, 255])
    expect([0, 63, 64, 127, 128, 191, 192, 255].map((v) => posterizeChannel(v, 3))).toEqual([0, 0, 128, 128, 128, 128, 255, 255])
    expect([0, 42, 43, 84, 85, 127, 128, 170, 212, 213, 255].map((v) => posterizeChannel(v, 4))).toEqual([0, 0, 85, 85, 85, 85, 170, 170, 170, 255, 255])
    for (const levels of [2, 3, 4, 5, 6, 7, 8]) {
      for (let value = 0; value < 256; value += 1) {
        const out = posterizeChannel(value, levels)
        expect(out).toBeGreaterThanOrEqual(0)
        expect(out).toBeLessThanOrEqual(255)
      }
    }
    expect(() => posterizeChannel(100, 1)).toThrowError(expect.objectContaining({ code: 'POSTERIZE-1001' }))
    expect(() => posterizeChannel(100, 9)).toThrowError(expect.objectContaining({ code: 'POSTERIZE-1001' }))
  })

  it('posterizes channels independently while preserving alpha and clearing hidden RGB at alpha=0', async () => {
    const pixels = new Uint8ClampedArray([
      10, 127, 255, 255,
      250, 0, 200, 0,
      100, 150, 200, 153,
    ])
    const result = await posterizePixels(pixels, 3, 1, { levels: 4 }, { yieldEvery: async () => {} })
    expect(Array.from(result.data.subarray(0, 4))).toEqual([0, 85, 255, 255])
    expect(Array.from(result.data.subarray(4, 8))).toEqual([0, 0, 0, 0])
    expect(Array.from(result.data.subarray(8, 12))).toEqual([85, 170, 170, 153])
    expect(result.levels).toBe(4)
    expect(result.semantics).toBe(POSTERIZE_SEMANTICS)
    expect(POSTERIZE_SEMANTICS).toContain('not duotone')
    expect(POSTERIZE_SEMANTICS).toContain('alpha=0 clears hidden RGB')
  })

  it('validates levels/dimensions and supports cancellation and yields', async () => {
    const data = new Uint8ClampedArray(4)
    await expect(posterizePixels(data, 1, 1, { levels: 1 })).rejects.toMatchObject({ code: 'POSTERIZE-1001' })
    await expect(posterizePixels(data, 1, 1, { levels: 9 })).rejects.toMatchObject({ code: 'POSTERIZE-1001' })
    await expect(posterizePixels(new Uint8ClampedArray(0), 0, 1, { levels: 4 })).rejects.toMatchObject({ code: 'POSTERIZE-1001' })
    await expect(posterizePixels(data, 1, 1, { levels: 4 }, { shouldCancel: () => true, yieldEvery: async () => {} })).rejects.toMatchObject({ code: 'POSTERIZE-9001' })
    let yields = 0
    const tall = new Uint8ClampedArray(2 * 70 * 4).fill(200)
    const result = await posterizePixels(tall, 2, 70, { levels: 2 }, { yieldEvery: async () => { yields += 1 } })
    expect(yields).toBeGreaterThan(1)
    expect(result.totalPixels).toBe(140)
  })
})
