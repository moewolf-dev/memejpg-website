import { describe, expect, it } from 'vitest'

import {
  MAX_BATCH_COUNT,
  MAX_EDGE,
  MAX_FILES,
  MAX_INPUT_BYTES,
  MAX_PIXELS,
  TIER_PROFILES,
  checkBatchCount,
  checkInputCollection,
  checkSize,
  detectDeviceTier,
  fitIntoLimit,
  pixelsOf,
  tierProfile,
} from './limits'

describe('product limits', () => {
  it('exposes a 4K-square ceiling', () => {
    expect(MAX_EDGE).toBe(4096)
    expect(MAX_PIXELS).toBe(16_777_216)
    expect(MAX_PIXELS).toBe(MAX_EDGE * MAX_EDGE)
  })

  it('accepts an exact-corner square', () => {
    const result = checkSize({ width: 4096, height: 4096 })
    expect(result.ok).toBe(true)
    expect(result.pixels).toBe(MAX_PIXELS)
    expect(result.violations).toEqual([])
  })

  it('accepts a 4K UHD canvas', () => {
    expect(checkSize({ width: 3840, height: 2160 }).ok).toBe(true)
  })

  it('rejects an edge above the ceiling even when the area is under the cap', () => {
    const result = checkSize({ width: 5000, height: 3000 })
    expect(result.ok).toBe(false)
    expect(result.violations.map((v) => v.reason)).toContain('edge-exceeded')
    expect(result.pixels).toBeLessThan(MAX_PIXELS)
  })

  it('rejects the historical 8192 tile', () => {
    expect(checkSize({ width: 8192, height: 8192 }).ok).toBe(false)
  })

  it.each([
    [{ width: 0, height: 100 }],
    [{ width: -10, height: 100 }],
    [{ width: Number.NaN, height: 100 }],
    [{ width: Number.POSITIVE_INFINITY, height: 100 }],
  ])('rejects non-positive size %o', (size) => {
    const result = checkSize(size as { width: number; height: number })
    expect(result.ok).toBe(false)
    expect(result.violations[0]?.reason).toBe('non-positive')
  })

  it('rejects fractional dimensions', () => {
    const result = checkSize({ width: 100.5, height: 100 })
    expect(result.ok).toBe(false)
    expect(result.violations.map((v) => v.reason)).toContain('non-integer')
  })

  it('counts pixels of a truncated size', () => {
    expect(pixelsOf({ width: 10.9, height: 3.2 })).toBe(30)
    expect(pixelsOf({ width: Number.NaN, height: 10 })).toBe(0)
  })
})

describe('fitIntoLimit', () => {
  it('clamps an oversized square to the corner', () => {
    expect(fitIntoLimit({ width: 8192, height: 8192 })).toEqual({ width: 4096, height: 4096 })
  })

  it('preserves the aspect ratio of an oversized landscape canvas', () => {
    expect(fitIntoLimit({ width: 8192, height: 4096 })).toEqual({ width: 4096, height: 2048 })
  })

  it('leaves an in-range canvas untouched', () => {
    expect(fitIntoLimit({ width: 1080, height: 1920 })).toEqual({ width: 1080, height: 1920 })
    expect(fitIntoLimit({ width: 3840, height: 2160 })).toEqual({ width: 3840, height: 2160 })
  })

  it('binds on the long edge for 4:5', () => {
    // 4:5 taller than wide: the long edge hits 4096 first.
    expect(fitIntoLimit({ width: 4000, height: 5000 })).toEqual({ width: 3276, height: 4096 })
  })

  it('always returns a size that passes checkSize', () => {
    const aspects = [
      { width: 1, height: 1 },
      { width: 16, height: 9 },
      { width: 9, height: 16 },
      { width: 2, height: 3 },
      { width: 21, height: 9 },
      { width: 1, height: 100 },
      { width: 10000, height: 10000 },
    ]
    for (const aspect of aspects) {
      const fitted = fitIntoLimit({ width: aspect.width * 512, height: aspect.height * 512 })
      expect(checkSize(fitted).ok, `${aspect.width}:${aspect.height}`).toBe(true)
    }
  })
})

describe('batch and input collection limits', () => {
  it('caps the batch count at 30', () => {
    expect(MAX_BATCH_COUNT).toBe(30)
    expect(checkBatchCount(1).ok).toBe(true)
    expect(checkBatchCount(30).ok).toBe(true)
    expect(checkBatchCount(31).ok).toBe(false)
    expect(checkBatchCount(0).ok).toBe(false)
    expect(checkBatchCount(1.5).ok).toBe(false)
  })

  it('caps the input collection', () => {
    expect(checkInputCollection({ files: MAX_FILES, bytes: MAX_INPUT_BYTES }).ok).toBe(true)
    expect(checkInputCollection({ files: MAX_FILES + 1, bytes: 0 }).ok).toBe(false)
    expect(checkInputCollection({ files: 1, bytes: MAX_INPUT_BYTES + 1 }).ok).toBe(false)
  })
})

describe('device tiers', () => {
  it('starts low when the platform exposes nothing', () => {
    expect(detectDeviceTier({})).toBe('low')
  })

  it('treats low memory or low core count as low', () => {
    expect(detectDeviceTier({ deviceMemory: 2, hardwareConcurrency: 16 })).toBe('low')
    expect(detectDeviceTier({ deviceMemory: 16, hardwareConcurrency: 4 })).toBe('low')
  })

  it('returns medium for the ambiguous middle', () => {
    expect(detectDeviceTier({ deviceMemory: 8, hardwareConcurrency: 16 })).toBe('medium')
    expect(detectDeviceTier({ deviceMemory: 16, hardwareConcurrency: 8 })).toBe('medium')
    expect(detectDeviceTier({ hardwareConcurrency: 12 })).toBe('medium')
  })

  it('requires both signals for high', () => {
    expect(detectDeviceTier({ deviceMemory: 16, hardwareConcurrency: 12 })).toBe('high')
  })

  it('never lowers the output ceiling per tier', () => {
    // The output limit lives in checkSize; tiers only differ in concurrency,
    // resident input pixels and batch size.
    for (const profile of Object.values(TIER_PROFILES)) {
      expect(profile.residentInputPixels).toBeLessThanOrEqual(MAX_PIXELS)
    }
    expect(tierProfile('low').batchCount).toBeLessThan(tierProfile('high').batchCount)
    expect(tierProfile('high').concurrency).toBe(3)
  })
})
