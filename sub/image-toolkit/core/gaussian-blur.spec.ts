import { describe, expect, it } from 'vitest'

import {
  DEFAULT_GAUSSIAN_CONFIG,
  GAUSSIAN_BLUR_SEMANTICS,
  gaussianBlurPixels,
  MAX_GAUSSIAN_OPERATIONS,
  normalizeGaussianConfig,
  parseGaussianConfig,
} from './gaussian-blur'

function expectCode(run: () => unknown, code: string): void {
  try {
    run()
  } catch (error) {
    expect((error as { code?: string }).code).toBe(code)
    return
  }
  throw new Error(`expected ToolkitError ${code}`)
}

function kernel(sigma: number, radius: number): number[] {
  const raw: number[] = []
  let sum = 0
  for (let k = -radius; k <= radius; k += 1) {
    const value = Math.exp(-(k * k) / (2 * sigma * sigma))
    raw.push(value)
    sum += value
  }
  return raw.map((value) => value / sum)
}

function rgba(pixels: number[][]): Uint8ClampedArray {
  const out = new Uint8ClampedArray(pixels.length * 4)
  pixels.forEach((pixel, index) => out.set(pixel, index * 4))
  return out
}

describe('gaussian-blur core', () => {
  it('convolves exact normalized symmetric kernels with explicit clamp, reflect and wrap boundary semantics', () => {
    const width = 5
    const weights = kernel(1, 2)
    const w0 = weights[2]
    const w1 = weights[1]
    const w2 = weights[0]
    const delta = rgba([
      [255, 0, 0, 255], [0, 0, 0, 255], [0, 0, 0, 255], [0, 0, 0, 255], [0, 0, 0, 255],
    ])
    const clamp = gaussianBlurPixels(delta, width, 1, { sigma: 1, radius: 2, boundary: 'clamp' })
    expect(clamp).toMatchObject({
      width, height: 1, sigma: 1, radius: 2, boundary: 'clamp', kernelLength: 5,
      totalPixels: 5, operations: 5 * (4 * 2 + 4), premultipliedAlpha: true,
      semantics: GAUSSIAN_BLUR_SEMANTICS,
    })
    const redAt = (result: ReturnType<typeof gaussianBlurPixels>, x: number) => result.data[x * 4]
    expect(redAt(clamp, 0)).toBe(Math.round(255 * Math.min(1, w2 + w1 + w0)))
    expect(redAt(clamp, 1)).toBe(Math.round(255 * Math.min(1, w2 + w1)))
    expect(redAt(clamp, 2)).toBe(Math.round(255 * w2))
    expect(redAt(clamp, 3)).toBe(0)
    expect(redAt(clamp, 4)).toBe(0)
    // Clamp boundary gains energy at the edge because virtual samples replicate the edge pixel.
    expect(redAt(clamp, 0)).toBeGreaterThan(redAt(clamp, 1))

    const reflect = gaussianBlurPixels(delta, width, 1, { sigma: 1, radius: 2, boundary: 'reflect' })
    expect(redAt(reflect, 0)).toBe(Math.round(255 * w0))
    expect(redAt(reflect, 1)).toBe(Math.round(255 * w1))
    expect(redAt(reflect, 2)).toBe(Math.round(255 * w2))
    expect(redAt(reflect, 3)).toBe(0)
    expect(redAt(reflect, 4)).toBe(0)
    expect(redAt(reflect, 0)).toBeLessThan(redAt(clamp, 0))

    const wrap = gaussianBlurPixels(delta, width, 1, { sigma: 1, radius: 2, boundary: 'wrap' })
    expect(redAt(wrap, 0)).toBe(Math.round(255 * w0))
    expect(redAt(wrap, 1)).toBe(Math.round(255 * w1))
    expect(redAt(wrap, 2)).toBe(Math.round(255 * w2))
    expect(redAt(wrap, 3)).toBe(Math.round(255 * w2))
    expect(redAt(wrap, 4)).toBe(Math.round(255 * w1))
    const wrapSum = Array.from({ length: width }, (_, x) => redAt(wrap, x)).reduce((a, b) => a + b, 0)
    expect(Math.abs(wrapSum - 255)).toBeLessThanOrEqual(2)

    // Vertical pass uses the same kernel and boundary semantics; a vertical delta spreads along y identically.
    const verticalDelta = rgba([[255, 0, 0, 255], [0, 0, 0, 255], [0, 0, 0, 255], [0, 0, 0, 255], [0, 0, 0, 255]])
    const vertical = gaussianBlurPixels(verticalDelta, 1, 5, { sigma: 1, radius: 2, boundary: 'wrap' })
    for (let y = 0; y < 5; y += 1) expect(vertical.data[y * 4]).toBe(redAt(wrap, y))
    const verticalReflect = gaussianBlurPixels(verticalDelta, 1, 5, { sigma: 1, radius: 2, boundary: 'reflect' })
    expect(verticalReflect.data[0]).toBe(Math.round(255 * w0))
    expect(verticalReflect.data[4]).toBe(Math.round(255 * w1))
    expect(verticalReflect.data[8]).toBe(Math.round(255 * w2))
    expect(verticalReflect.data[12]).toBe(0)
    expect(verticalReflect.data[16]).toBe(0)
  })

  it('preserves uniform images and 1x1 partial-alpha pixels exactly', () => {
    const width = 7
    const height = 5
    const uniform = new Uint8ClampedArray(width * height * 4)
    for (let i = 0; i < width * height; i += 1) uniform.set([100, 150, 200, 255], i * 4)
    const blurred = gaussianBlurPixels(uniform, width, height, { sigma: 3, radius: 8, boundary: 'reflect' })
    for (let i = 0; i < width * height; i += 1) {
      expect(Array.from(blurred.data.subarray(i * 4, i * 4 + 4))).toEqual([100, 150, 200, 255])
    }
    const single = rgba([[10, 20, 30, 128]])
    for (const boundary of ['clamp', 'reflect', 'wrap'] as const) {
      const result = gaussianBlurPixels(single, 1, 1, { sigma: 2, radius: 6, boundary })
      expect(Array.from(result.data)).toEqual([10, 20, 30, 128])
    }
  })

  it('uses premultiplied alpha, never bleeds hidden RGB, and clears output RGB when alpha is zero', () => {
    const weights = kernel(1, 1)
    const hidden = rgba([
      [255, 0, 0, 0],
      [0, 0, 255, 255],
      [0, 255, 0, 0],
    ])
    const out = gaussianBlurPixels(hidden, 3, 1, { sigma: 1, radius: 1, boundary: 'clamp' })
    for (let x = 0; x < 3; x += 1) {
      const pixel = Array.from(out.data.subarray(x * 4, x * 4 + 4))
      expect(pixel[0], `red must not leak at x=${x}`).toBe(0)
      expect(pixel[1], `green must not leak at x=${x}`).toBe(0)
      expect(pixel[2], `blue remains visible at x=${x}`).toBe(255)
    }
    expect(out.data[3]).toBe(Math.round(255 * weights[0]))
    expect(out.data[7]).toBe(Math.round(255 * weights[1]))
    expect(out.data[11]).toBe(Math.round(255 * weights[0]))

    const transparent = gaussianBlurPixels(rgba([[123, 45, 67, 0], [99, 88, 77, 0]]), 2, 1, { sigma: 1, radius: 1, boundary: 'wrap' })
    expect(Array.from(transparent.data)).toEqual([0, 0, 0, 0, 0, 0, 0, 0])

    // Partial opaque color over transparent stays un-tinted and alpha-weighted; far transparent output clears RGB.
    const partial = gaussianBlurPixels(rgba([[255, 0, 0, 255], [0, 0, 0, 0], [0, 0, 0, 0]]), 3, 1, { sigma: 1, radius: 1, boundary: 'clamp' })
    expect(Array.from(partial.data.subarray(0, 4))).toEqual([255, 0, 0, Math.round(255 * Math.min(1, weights[0] + weights[1]))])
    expect(Array.from(partial.data.subarray(4, 8))).toEqual([255, 0, 0, Math.round(255 * weights[0])])
    expect(Array.from(partial.data.subarray(8, 12))).toEqual([0, 0, 0, 0])
  })

  it('validates and normalizes config, enforces limits and supports cancellation', () => {
    expect(DEFAULT_GAUSSIAN_CONFIG).toEqual({ sigma: 2, radius: 6, boundary: 'clamp' })
    expect(normalizeGaussianConfig(null)).toEqual({ config: DEFAULT_GAUSSIAN_CONFIG, warnings: [] })
    expect(normalizeGaussianConfig({ sigma: 0, radius: 99, boundary: 'bad' })).toEqual({
      config: DEFAULT_GAUSSIAN_CONFIG,
      warnings: [
        { field: 'sigma', reason: 'expected-number-0.1-16' },
        { field: 'radius', reason: 'expected-integer-1-32' },
        { field: 'boundary', reason: 'expected-clamp-reflect-or-wrap' },
      ],
    })
    expect(normalizeGaussianConfig({ sigma: '3.5', radius: '4', boundary: 'wrap' })).toEqual({
      config: { sigma: 3.5, radius: 4, boundary: 'wrap' }, warnings: [],
    })
    expect(normalizeGaussianConfig('bad')).toEqual({
      config: DEFAULT_GAUSSIAN_CONFIG,
      warnings: [{ field: 'config', reason: 'expected-object' }],
    })
    expect(parseGaussianConfig(undefined)).toEqual(DEFAULT_GAUSSIAN_CONFIG)
    expectCode(() => parseGaussianConfig('bad'), 'GAUSS-1001')
    expectCode(() => parseGaussianConfig({ sigma: Number.NaN }), 'GAUSS-1001')
    expectCode(() => parseGaussianConfig({ sigma: 16.1 }), 'GAUSS-1001')
    expectCode(() => parseGaussianConfig({ radius: 1.5 }), 'GAUSS-1001')
    expectCode(() => parseGaussianConfig({ radius: 0 }), 'GAUSS-1001')
    expectCode(() => parseGaussianConfig({ boundary: 'mirror' }), 'GAUSS-1001')

    const small = new Uint8ClampedArray(4 * 4 * 4).fill(255)
    expectCode(() => gaussianBlurPixels(small, 0, 4), 'GAUSS-1001')
    expectCode(() => gaussianBlurPixels(small, 4, 4, { sigma: 0 }), 'GAUSS-1001')
    expectCode(() => gaussianBlurPixels(small.subarray(0, 10), 4, 4), 'GAUSS-1001')
    expectCode(() => gaussianBlurPixels(small, 4097, 1), 'GAUSS-1004')
    const million = new Uint8ClampedArray(1000 * 1000 * 4)
    expect(1000 * 1000 * (4 * 32 + 4)).toBeGreaterThan(MAX_GAUSSIAN_OPERATIONS)
    expectCode(() => gaussianBlurPixels(million, 1000, 1000, { sigma: 1, radius: 32 }), 'GAUSS-1004')
    expectCode(() => gaussianBlurPixels(small, 4, 4, { sigma: 1, radius: 1 }, { shouldCancel: () => true }), 'GAUSS-9001')
  })
})
