import { describe, expect, it } from 'vitest'

import { normalizeSketchConfig, sketchGaussianWeights, sketchPixels, SKETCH_SEMANTICS } from './sketch'

function imageFromGray(width: number, height: number, fn: (x: number, y: number) => [number, number, number]): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b] = fn(x, y)
      const at = (y * width + x) * 4
      out[at] = r
      out[at + 1] = g
      out[at + 2] = b
      out[at + 3] = 255
    }
  }
  return out
}

describe('sketch core', () => {
  it('performs grayscale inverse + Gaussian blur + color-dodge with tonal levels (not edge binary)', async () => {
    const width = 15
    const height = 9
    const pixels = imageFromGray(width, height, (x) => {
      if (x === 7) return [30, 30, 30]
      if (x === 6 || x === 8) return [150, 150, 150]
      return [255, 255, 255]
    })
    const result = await sketchPixels(pixels, width, height, { radius: 2 }, { yieldEvery: async () => {} })
    const at = (x: number, y: number) => result.data[(y * width + x) * 4]
    expect(at(0, 0)).toBeGreaterThan(245)
    expect(at(7, 4)).toBeLessThan(150)
    expect(at(6, 4)).toBeGreaterThan(at(7, 4))
    expect(at(6, 4)).toBeLessThan(at(0, 0))
    expect(result.distinctGrayLevels).toBeGreaterThan(2)
    expect(result.minGray).toBeLessThan(result.maxGray)
    expect(result.semantics).toBe(SKETCH_SEMANTICS)
    expect(result).toMatchObject({ width, height, radius: 2, sigma: 1, visiblePixels: width * height, transparentPixels: 0 })
  })

  it('preserves alpha byte-for-byte for visible pixels and clears hidden RGB at alpha=0', async () => {
    const width = 4
    const height = 1
    const pixels = new Uint8ClampedArray([
      0, 0, 0, 128,
      128, 128, 128, 64,
      0, 255, 0, 0,
      255, 255, 255, 255,
    ])
    const result = await sketchPixels(pixels, width, height, { radius: 1 }, { yieldEvery: async () => {} })
    expect(result.data[3]).toBe(128)
    expect(result.data[7]).toBe(64)
    expect(result.data[11]).toBe(0)
    expect(Array.from(result.data.subarray(8, 12))).toEqual([0, 0, 0, 0])
    expect(result.data[15]).toBe(255)
    expect(result.data[12]).toBe(result.data[13])
    expect(result.data[13]).toBe(result.data[14])
    expect(result.visiblePixels).toBe(3)
    expect(result.transparentPixels).toBe(1)
    const weights = sketchGaussianWeights(1)
    expect(weights[0]).toBeCloseTo(weights[2], 12)
    expect(weights[0] + weights[1] + weights[2]).toBeCloseTo(1, 12)
  })

  it('validates config/limits and supports cancellation/yields', async () => {
    expect(normalizeSketchConfig({ radius: 0 })).toEqual({
      config: { radius: 4 },
      warnings: [{ field: 'radius', reason: 'expected-integer-1-16' }],
    })
    expect(normalizeSketchConfig({ radius: 17 }).warnings[0].field).toBe('radius')
    const data = new Uint8ClampedArray(4 * 4 * 4).fill(200)
    await expect(sketchPixels(data, 4, 4, { radius: 0 })).rejects.toMatchObject({ code: 'SKETCH-1001' })
    await expect(sketchPixels(data, 0, 4)).rejects.toMatchObject({ code: 'SKETCH-1001' })
    const big = new Uint8ClampedArray(2048 * 1024 * 4)
    await expect(sketchPixels(big, 2048, 1024, { radius: 16 })).rejects.toMatchObject({ code: 'SKETCH-1004' })
    await expect(sketchPixels(data, 4, 4, { radius: 1 }, { shouldCancel: () => true, yieldEvery: async () => {} })).rejects.toMatchObject({ code: 'SKETCH-9001' })
    let yields = 0
    const tall = new Uint8ClampedArray(2 * 40 * 4).fill(200)
    const result = await sketchPixels(tall, 2, 40, { radius: 1 }, { yieldEvery: async () => { yields += 1 } })
    expect(yields).toBeGreaterThan(1)
    expect(result.data.length).toBe(2 * 40 * 4)
  })
})
