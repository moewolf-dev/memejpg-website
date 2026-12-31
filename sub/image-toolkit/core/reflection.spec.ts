import { describe, expect, it } from 'vitest'

import { reflectionFadeAlpha, reflectionPixels, REFLECTION_SEMANTICS } from './reflection'

describe('reflection core', () => {
  it('preserves original rows, inserts transparent gap, mirrors bottom rows and fades reflection alpha', async () => {
    const pixels = new Uint8ClampedArray([
      10, 20, 30, 255, 40, 50, 60, 200,
      70, 80, 90, 128, 100, 110, 120, 0,
      130, 140, 150, 255, 160, 170, 180, 255,
    ])
    const result = await reflectionPixels(pixels, 2, 3, { gap: 2, heightPercent: 100, opacity: 50 }, { yieldEvery: async () => {} })
    expect([result.width, result.height]).toEqual([2, 8])
    expect(result.reflectionHeight).toBe(3)
    expect(result.semantics).toBe(REFLECTION_SEMANTICS)
    // Original region preserved byte-for-byte (including hidden RGB at alpha=0).
    for (let i = 0; i < pixels.length; i += 1) expect(result.data[i]).toBe(pixels[i])
    // Gap rows transparent.
    for (let i = 3 * 2 * 4; i < 5 * 2 * 4; i += 1) expect(result.data[i]).toBe(0)
    // Reflection row 0 mirrors source bottom row with 50% opacity: alpha 255->128, 255->128.
    expect(Array.from(result.data.subarray(5 * 2 * 4, 5 * 2 * 4 + 8))).toEqual([130, 140, 150, 128, 160, 170, 180, 128])
    // Row 1 mirrors source row 1 (index height-2=1): alpha 128*0.5*0.5=32, alpha0 hidden gets zeros.
    expect(Array.from(result.data.subarray(6 * 2 * 4, 6 * 2 * 4 + 8))).toEqual([70, 80, 90, 32, 0, 0, 0, 0])
    // Last row fade is zero (transparent) even though source top row is opaque.
    expect(Array.from(result.data.subarray(7 * 2 * 4, 7 * 2 * 4 + 8))).toEqual([0, 0, 0, 0, 0, 0, 0, 0])
  })

  it('handles gap 0, single-row reflection, zero opacity and exact fade alpha formula', () => {
    expect(reflectionFadeAlpha(255, 0, 1, 50)).toBe(128)
    expect(reflectionFadeAlpha(255, 0, 4, 80)).toBe(204)
    expect(reflectionFadeAlpha(255, 1, 4, 80)).toBe(136)
    expect(reflectionFadeAlpha(255, 2, 4, 80)).toBe(68)
    expect(reflectionFadeAlpha(255, 3, 4, 80)).toBe(0)
    expect(reflectionFadeAlpha(255, 0, 4, 0)).toBe(0)
    expect(reflectionFadeAlpha(0, 0, 4, 100)).toBe(0)
  })

  it('validates config/output limits and supports cancellation/yields', async () => {
    const pixels = new Uint8ClampedArray([1, 2, 3, 255])
    const single = await reflectionPixels(pixels, 1, 1, { gap: 0, heightPercent: 50, opacity: 100 }, { yieldEvery: async () => {} })
    expect([single.width, single.height]).toEqual([1, 2])
    expect(Array.from(single.data)).toEqual([1, 2, 3, 255, 1, 2, 3, 255])
    await expect(reflectionPixels(pixels, 1, 1, { gap: -1, heightPercent: 50, opacity: 50 })).rejects.toMatchObject({ code: 'REFLECT-1001' })
    await expect(reflectionPixels(pixels, 1, 1, { gap: 0, heightPercent: 101, opacity: 50 })).rejects.toMatchObject({ code: 'REFLECT-1001' })
    await expect(reflectionPixels(pixels, 1, 1, { gap: 0, heightPercent: 50, opacity: 101 })).rejects.toMatchObject({ code: 'REFLECT-1001' })
    await expect(reflectionPixels(new Uint8ClampedArray(0), 0, 1, { gap: 0, heightPercent: 50, opacity: 50 })).rejects.toMatchObject({ code: 'REFLECT-1001' })
    await expect(reflectionPixels(pixels, 1, 1, { gap: 0, heightPercent: 50, opacity: 50 }, { shouldCancel: () => true, yieldEvery: async () => {} })).rejects.toMatchObject({ code: 'REFLECT-9001' })
    // source 4096x1 + gap 1024 + reflection 1 = 5122 > 4096 edge limit.
    const wide = new Uint8ClampedArray(4096 * 4).fill(255)
    await expect(reflectionPixels(wide, 4096, 1, { gap: 1024, heightPercent: 100, opacity: 50 })).rejects.toMatchObject({ code: 'REFLECT-1004' })
    let yields = 0
    const tall = new Uint8ClampedArray(2 * 80 * 4).fill(200)
    const result = await reflectionPixels(tall, 2, 80, { gap: 2, heightPercent: 50, opacity: 50 }, { yieldEvery: async () => { yields += 1 } })
    expect(yields).toBeGreaterThan(1)
    expect(result.totalPixels).toBe(2 * (80 + 2 + 40))
  })
})
