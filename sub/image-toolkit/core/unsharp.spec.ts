import { describe, expect, it } from 'vitest'

import {
  DEFAULT_UNSHARP_CONFIG,
  gaussianKernel,
  MAX_UNSHARP_AMOUNT,
  MAX_UNSHARP_EDGE,
  MAX_UNSHARP_OPERATIONS,
  MAX_UNSHARP_PIXELS,
  MAX_UNSHARP_RADIUS,
  MAX_UNSHARP_THRESHOLD,
  normalizeUnsharpConfig,
  unsharpMaskPixels,
  unsharpOperations,
} from './unsharp'

const noYield = async () => undefined

function pixels(list: number[][]): Uint8ClampedArray {
  return new Uint8ClampedArray(list.flat())
}

describe('unsharp mask configuration', () => {
  it('normalizes values and clamps hostile input with warnings', () => {
    expect(normalizeUnsharpConfig(undefined)).toEqual({ config: DEFAULT_UNSHARP_CONFIG, warnings: [] })
    expect(normalizeUnsharpConfig({ radius: 5, amount: 180, threshold: 12 })).toEqual({
      config: { radius: 5, amount: 180, threshold: 12 },
      warnings: [],
    })
    const clamped = normalizeUnsharpConfig({ radius: 99, amount: -20, threshold: 999 })
    expect(clamped.config).toEqual({ radius: MAX_UNSHARP_RADIUS, amount: 0, threshold: MAX_UNSHARP_THRESHOLD })
    expect(clamped.warnings.map((warning) => warning.field)).toEqual(['radius', 'amount', 'threshold'])
    expect(normalizeUnsharpConfig({ radius: 'NaN', amount: 'x' }).warnings.map((warning) => warning.reason)).toEqual([
      'expected-number',
      'expected-number',
    ])
    expect(normalizeUnsharpConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
    expect(MAX_UNSHARP_AMOUNT).toBe(300)
  })

  it('builds a normalized symmetric Gaussian kernel and estimates operations', () => {
    const { weights, half } = gaussianKernel(1)
    expect(half).toBe(3)
    expect(weights).toHaveLength(7)
    expect(weights.reduce((sum, weight) => sum + weight, 0)).toBeCloseTo(1, 12)
    expect(weights[half - 1]).toBeCloseTo(weights[half + 1], 12)
    expect(weights[half]).toBeGreaterThan(weights[half + 1])
    expect(unsharpOperations(100, 50, 1)).toBe(100 * 50 * 7 * 2)
    expect(unsharpOperations(4096, 4096, 12)).toBeGreaterThan(MAX_UNSHARP_OPERATIONS)
  })
})

describe('unsharp mask pixels', () => {
  it('sharpens edges, preserves alpha and skips fully transparent pixels', async () => {
    const source = pixels([
      [100, 100, 100, 255], [140, 140, 140, 128], [100, 100, 100, 255],
    ])
    const result = await unsharpMaskPixels(source, 3, 1, { radius: 1, amount: 100, threshold: 0 }, { yieldEvery: noYield })
    expect(result.totalPixels).toBe(3)
    expect(result.operations).toBe(3 * 7 * 2)
    const center = Array.from(result.data.slice(4, 8))
    expect(center[0]).toBeGreaterThan(140)
    expect(center[0]).toBe(center[1])
    expect(center[0]).toBe(center[2])
    expect(center[3]).toBe(128)
    expect(result.modifiedPixels).toBeGreaterThan(0)
    // alpha=0 neighbours do not bleed colour into opaque pixels
    const transparent = pixels([
      [255, 255, 255, 0], [100, 100, 100, 255], [100, 100, 100, 255],
    ])
    const clean = await unsharpMaskPixels(transparent, 3, 1, { radius: 1, amount: 100, threshold: 0 }, { yieldEvery: noYield })
    expect(Array.from(clean.data.slice(0, 4))).toEqual([255, 255, 255, 0])
    expect(Array.from(clean.data.slice(4, 8))).toEqual([100, 100, 100, 255])
    expect(clean.modifiedPixels).toBe(0)
  })

  it('keeps pixels below the threshold and applies at the exact integer boundary', async () => {
    const source = pixels([
      [100, 100, 100, 255], [140, 140, 140, 255], [100, 100, 100, 255],
    ])
    const { weights, half } = gaussianKernel(1)
    // Centre blur for a symmetric 1-D row = 100 + 40 * centreWeight.
    const blurredCenter = 100 + 40 * weights[half]
    const maxDiff = 140 - blurredCenter
    const lower = Math.floor(maxDiff)
    const upper = lower + 1
    expect(maxDiff).toBeGreaterThanOrEqual(lower)
    expect(maxDiff).toBeLessThan(upper)
    const applied = await unsharpMaskPixels(source, 3, 1, { radius: 1, amount: 100, threshold: lower }, { yieldEvery: noYield })
    expect(Array.from(applied.data.slice(4, 8))).toEqual([
      Math.round(140 + (140 - blurredCenter)),
      Math.round(140 + (140 - blurredCenter)),
      Math.round(140 + (140 - blurredCenter)),
      255,
    ])
    const skipped = await unsharpMaskPixels(source, 3, 1, { radius: 1, amount: 100, threshold: upper }, { yieldEvery: noYield })
    expect(Array.from(skipped.data)).toEqual(Array.from(source))
    expect(skipped.modifiedPixels).toBe(0)
    const extreme = await unsharpMaskPixels(source, 3, 1, { radius: 1, amount: 100, threshold: 255 }, { yieldEvery: noYield })
    expect(Array.from(extreme.data)).toEqual(Array.from(source))
  })

  it('is a no-op for amount 0 and supports cancellation and invalid buffers', async () => {
    const source = pixels([[10, 20, 30, 255], [200, 100, 50, 255]])
    const zero = await unsharpMaskPixels(source, 2, 1, { radius: 2, amount: 0, threshold: 0 }, { yieldEvery: noYield })
    expect(Array.from(zero.data)).toEqual(Array.from(source))
    expect(zero.modifiedPixels).toBe(0)
    expect(zero.operations).toBe(0)
    await expect(
      unsharpMaskPixels(source, 2, 1, { radius: 1, amount: 100, threshold: 0 }, { shouldCancel: () => true, yieldEvery: noYield }),
    ).rejects.toThrow('cancelled')
    await expect(unsharpMaskPixels(new Uint8ClampedArray(4), 2, 2, DEFAULT_UNSHARP_CONFIG)).rejects.toThrow()
    expect(MAX_UNSHARP_PIXELS).toBe(2_000_000)
    expect(MAX_UNSHARP_EDGE).toBe(4096)
  })
})
