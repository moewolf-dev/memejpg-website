import { describe, expect, it } from 'vitest'

import {
  DEFAULT_MOTION_CONFIG,
  motionBlurPixels,
  MOTION_SEMANTICS,
  normalizeMotionConfig,
} from './motion-blur'

function blackCanvas(width: number, height: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i += 1) out[i * 4 + 3] = 255
  return out
}

describe('motion-blur core', () => {
  it('uses explicit angle/length linear taps, is directional and differs from region blur', async () => {
    const width = 9
    const height = 9
    const base = blackCanvas(width, height)
    const center = (4 * width + 4) * 4
    base[center] = 255
    base[center + 1] = 255
    base[center + 2] = 255
    const horizontal = await motionBlurPixels(base, width, height, { angle: 0, length: 5 }, { yieldEvery: async () => {} })
    const vertical = await motionBlurPixels(base, width, height, { angle: 90, length: 5 }, { yieldEvery: async () => {} })
    const at = (data: Uint8ClampedArray, x: number, y: number) => data[(y * width + x) * 4]
    expect(at(horizontal.data, 2, 4)).toBeGreaterThan(40)
    expect(at(horizontal.data, 4, 2)).toBe(0)
    expect(at(vertical.data, 4, 2)).toBeGreaterThan(40)
    expect(at(vertical.data, 2, 4)).toBe(0)
    expect(at(horizontal.data, 2, 2)).toBe(0)
    expect(at(vertical.data, 2, 2)).toBe(0)
    // Horizontal row spread is not a symmetric 2D box/region blur.
    for (const x of [2, 3, 4, 5, 6]) expect(at(horizontal.data, x, 4)).toBeGreaterThan(40)
    for (const y of [2, 3, 4, 5, 6]) expect(at(horizontal.data, 4, y)).toBe(y === 4 ? at(horizontal.data, 4, 4) : 0)
    expect(horizontal).toMatchObject({ angle: 0, length: 5, premultipliedAlpha: true, semantics: MOTION_SEMANTICS })
    expect(horizontal.operations).toBe(width * height * 5 * 4)
    // Diagonal direction moves support off both axes.
    const diagonal = await motionBlurPixels(base, width, height, { angle: 45, length: 5 }, { yieldEvery: async () => {} })
    expect(at(diagonal.data, 2, 2)).toBeGreaterThan(0)
    expect(at(diagonal.data, 2, 4)).toBe(0)
  })

  it('uses premultiplied alpha, never leaks hidden RGB, replicate borders and length=1 identity', async () => {
    const pixels = new Uint8ClampedArray([
      0, 255, 0, 0,
      255, 0, 0, 255,
      0, 0, 255, 0,
    ])
    const out = await motionBlurPixels(pixels, 3, 1, { angle: 0, length: 3 }, { yieldEvery: async () => {} })
    expect(Array.from(out.data.subarray(4, 8))).toEqual([255, 0, 0, 85])
    expect(Array.from(out.data.subarray(0, 4))).toEqual([255, 0, 0, 85])
    expect(Array.from(out.data.subarray(8, 12))).toEqual([255, 0, 0, 85])

    const single = new Uint8ClampedArray([10, 20, 30, 255, 99, 88, 77, 0])
    const identity = await motionBlurPixels(single, 2, 1, { angle: 35, length: 1 }, { yieldEvery: async () => {} })
    expect(Array.from(identity.data)).toEqual([10, 20, 30, 255, 0, 0, 0, 0])

    const onePixel = new Uint8ClampedArray([100, 150, 200, 100])
    const clamped = await motionBlurPixels(onePixel, 1, 1, { angle: 45, length: 5 }, { yieldEvery: async () => {} })
    expect(Array.from(clamped.data)).toEqual([100, 150, 200, 100])
  })

  it('validates config/limits and supports cancellation/yields', async () => {
    expect(normalizeMotionConfig({ angle: 181, length: 0 })).toEqual({
      config: { ...DEFAULT_MOTION_CONFIG },
      warnings: [
        { field: 'angle', reason: 'expected-number-0-180' },
        { field: 'length', reason: 'expected-integer-1-64' },
      ],
    })
    const data = new Uint8ClampedArray(4 * 4 * 4).fill(255)
    await expect(motionBlurPixels(data, 4, 4, { angle: 0, length: 0 })).rejects.toMatchObject({ code: 'MOTION-1001' })
    await expect(motionBlurPixels(data, 4, 4, { angle: 200, length: 2 })).rejects.toMatchObject({ code: 'MOTION-1001' })
    await expect(motionBlurPixels(data, 0, 4)).rejects.toMatchObject({ code: 'MOTION-1001' })
    const big = new Uint8ClampedArray(1024 * 1024 * 4)
    await expect(motionBlurPixels(big, 1024, 1024, { angle: 0, length: 64 })).rejects.toMatchObject({ code: 'MOTION-1004' })
    await expect(motionBlurPixels(data, 4, 4, { angle: 0, length: 3 }, { shouldCancel: () => true, yieldEvery: async () => {} })).rejects.toMatchObject({ code: 'MOTION-9001' })
    let yields = 0
    const tall = new Uint8ClampedArray(2 * 40 * 4).fill(200)
    const result = await motionBlurPixels(tall, 2, 40, { angle: 15, length: 3 }, { yieldEvery: async () => { yields += 1 } })
    expect(yields).toBeGreaterThan(1)
    expect(result.totalPixels).toBe(80)
    expect(result.operations).toBe(80 * 3 * 4)
  })
})
