import { describe, expect, it } from 'vitest'

import {
  ADAPTIVE_SEMANTICS,
  adaptiveGaussianWeights,
  adaptiveThresholdPixels,
  normalizeAdaptiveThresholdConfig,
  otsuThresholdFromGray,
} from './adaptive-threshold'

function grayImage(width: number, height: number, value: (x: number, y: number) => number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const v = value(x, y)
      const at = (y * width + x) * 4
      out[at] = v
      out[at + 1] = v
      out[at + 2] = v
      out[at + 3] = 255
    }
  }
  return out
}

describe('adaptive-threshold core', () => {
  it('builds an odd Gaussian kernel and validates odd blockSize and offset ranges', async () => {
    const weights = adaptiveGaussianWeights(5)
    expect(weights.radius).toBe(2)
    expect(weights.weights).toHaveLength(5)
    expect(weights.sigma).toBeCloseTo(0.3 * (((5 - 1) * 0.5) - 1) + 0.8, 12)
    let sum = 0
    for (const w of weights.weights) sum += w
    expect(sum).toBeCloseTo(1, 12)
    expect(weights.weights[2]).toBeGreaterThan(weights.weights[0])
    expect(() => adaptiveGaussianWeights(4)).toThrowError(/odd integer/)
    expect(normalizeAdaptiveThresholdConfig({ blockSize: 4, offset: 21 })).toEqual({
      config: { blockSize: 11, offset: 2 },
      warnings: [
        { field: 'blockSize', reason: 'expected-odd-integer-3-31' },
        { field: 'offset', reason: 'expected-integer--20-20' },
      ],
    })
    const data = grayImage(3, 3, () => 128)
    await expect(adaptiveThresholdPixels(data, 3, 3, { blockSize: 4 })).rejects.toMatchObject({ code: 'ADAPTIVE-1001' })
    await expect(adaptiveThresholdPixels(data, 3, 3, { offset: 21 })).rejects.toMatchObject({ code: 'ADAPTIVE-1001' })
    await expect(adaptiveThresholdPixels(data, 0, 3)).rejects.toMatchObject({ code: 'ADAPTIVE-1001' })
  })

  it('handles uneven illumination locally and produces a different result from global Otsu', async () => {
    // Smooth left-to-right illumination gradient (70..220) with a dark scan text stripe at x=10.
    const width = 16
    const height = 6
    const value = (x: number, y: number) => {
      if (x === 10 && y >= 1 && y <= 4) return 25
      return 70 + x * 10
    }
    const pixels = grayImage(width, height, value)
    const result = await adaptiveThresholdPixels(pixels, width, height, { blockSize: 5, offset: 2 }, { yieldEvery: async () => {} })
    const at = (x: number, y: number) => result.data[(y * width + x) * 4]
    expect(at(10, 2)).toBe(0)
    expect(at(2, 0)).toBe(255)
    expect(at(14, 0)).toBe(255)
    expect(result.transparentPixels).toBe(0)
    expect(result.opaquePixels).toBe(width * height)
    expect(result.blackPixels).toBeGreaterThan(0)
    expect(result.whitePixels).toBeGreaterThan(0)
    expect(result.otsuBlackPixels).toBeGreaterThan(0)
    // Global Otsu marks the dark left gradient background black while the local map keeps it white.
    const gray = new Uint8Array(width * height)
    for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) gray[y * width + x] = value(x, y)
    const otsu = otsuThresholdFromGray(gray)
    expect(result.otsuThreshold).toBe(otsu)
    expect(gray[2] <= otsu).toBe(true)
    expect(gray[2] > 0).toBe(true)
    expect(at(2, 0)).toBe(255)
    expect(result.differenceFromOtsuPixels).toBeGreaterThan(0)
    expect(result.differentFromOtsu).toBe(true)
    expect(result.semantics).toBe(ADAPTIVE_SEMANTICS)
    expect(result.localThresholdMin).toBeLessThan(result.localThresholdMax)
    for (let i = 3; i < result.data.length; i += 4) expect(result.data[i]).toBe(255)
  })

  it('treats transparent pixels as white background without reading hidden RGB and keeps output opaque', async () => {
    const pixels = new Uint8ClampedArray(2 * 2 * 4)
    for (let i = 0; i < 4; i += 1) pixels.set([0, 0, 0, 0], i * 4)
    const transparent = await adaptiveThresholdPixels(pixels, 2, 2, { blockSize: 3, offset: 2 }, { yieldEvery: async () => {} })
    expect(transparent.transparentPixels).toBe(4)
    expect(transparent.blackPixels).toBe(0)
    expect(transparent.whitePixels).toBe(4)
    expect(Array.from(transparent.data)).toEqual([255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255])

    const mixed = new Uint8ClampedArray([
      0, 0, 0, 255,
      200, 0, 200, 128,
      255, 0, 255, 0,
    ])
    const out = await adaptiveThresholdPixels(mixed, 3, 1, { blockSize: 3, offset: 2 }, { yieldEvery: async () => {} })
    expect(out.partialPixels).toBe(1)
    expect(out.transparentPixels).toBe(1)
    expect(out.opaquePixels).toBe(1)
    for (let i = 3; i < out.data.length; i += 4) expect(out.data[i]).toBe(255)
  })

  it('enforces complexity limits and supports cancellation/yields', async () => {
    const big = new Uint8ClampedArray(2048 * 1024 * 4).fill(255)
    await expect(adaptiveThresholdPixels(big, 2048, 1024, { blockSize: 31, offset: 2 })).rejects.toMatchObject({ code: 'ADAPTIVE-1004' })
    const data = grayImage(4, 4, () => 128)
    await expect(adaptiveThresholdPixels(data, 4, 4, { blockSize: 3, offset: 2 }, { shouldCancel: () => true, yieldEvery: async () => {} })).rejects.toMatchObject({ code: 'ADAPTIVE-9001' })
    let yields = 0
    const tall = grayImage(2, 40, (x, y) => (x + y) % 255)
    const out = await adaptiveThresholdPixels(tall, 2, 40, { blockSize: 3, offset: 2 }, { yieldEvery: async () => { yields += 1 } })
    expect(yields).toBeGreaterThan(1)
    expect(out.totalPixels).toBe(80)
    expect(out.operations).toBe(80 * (2 * 3 + 6))
  })
})
