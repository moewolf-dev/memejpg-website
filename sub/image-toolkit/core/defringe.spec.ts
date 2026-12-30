import { describe, expect, it } from 'vitest'

import {
  DEFAULT_DEFRINGE_CONFIG,
  DEFRINGE_SEMANTICS,
  MAX_DEFRINGE_EDGE,
  MAX_DEFRINGE_RADIUS,
  MAX_DEFRINGE_PIXELS,
  defringePixels,
  normalizeDefringeConfig,
  parseDefringeConfig,
} from './defringe'

const noYield = { yieldEvery: async () => undefined }

function pixel(data: Uint8ClampedArray, width: number, x: number, y: number): number[] {
  const at = (y * width + x) * 4
  return Array.from(data.subarray(at, at + 4))
}

function fixture(): Uint8ClampedArray {
  return new Uint8ClampedArray([
    // x0 opaque
    100, 100, 100, 255,
    // x1 semi: radius 1 sees x0 and x2 opaque -> mean 150,100,50 with alpha 128
    255, 255, 255, 128,
    // x2 opaque
    200, 100, 0, 255,
    // x3 transparent with hidden RGB
    9, 8, 7, 0,
    // x4 semi: no opaque neighbor at radius 1, but radius 2 sees x2 and x6
    10, 20, 30, 200,
    // x5 transparent hidden
    1, 2, 3, 0,
    // x6 opaque
    0, 0, 255, 255,
  ])
}

describe('transparent edge defringe', () => {
  it('replaces semi-transparent RGB from opaque neighbors only and clears hidden transparent RGB', async () => {
    const source = fixture()
    const result = await defringePixels(source, 7, 1, DEFAULT_DEFRINGE_CONFIG, noYield)
    expect(result).toMatchObject({
      width: 7,
      height: 1,
      radius: 1,
      windowSize: 3,
      totalPixels: 7,
      transparentPixels: 2,
      opaquePixels: 3,
      semiTransparentPixels: 2,
      resolvedPixels: 1,
      unresolvedPixels: 1,
      modifiedPixels: 1,
      clearedHiddenPixels: 2,
      operations: 63,
      semantics: DEFRINGE_SEMANTICS,
    })
    expect(pixel(result.data, 7, 0, 0)).toEqual([100, 100, 100, 255])
    expect(pixel(result.data, 7, 1, 0)).toEqual([150, 100, 50, 128])
    expect(pixel(result.data, 7, 2, 0)).toEqual([200, 100, 0, 255])
    expect(pixel(result.data, 7, 3, 0)).toEqual([0, 0, 0, 0])
    // No trusted opaque neighbor: keep original RGB instead of inventing one.
    expect(pixel(result.data, 7, 4, 0)).toEqual([10, 20, 30, 200])
    expect(pixel(result.data, 7, 5, 0)).toEqual([0, 0, 0, 0])
    expect(pixel(result.data, 7, 6, 0)).toEqual([0, 0, 255, 255])
    // Input untouched.
    expect(Array.from(source.subarray(4, 8))).toEqual([255, 255, 255, 128])
    expect(Array.from(source.subarray(12, 16))).toEqual([9, 8, 7, 0])
  })

  it('uses the configured square Chebyshev radius and preserves alpha bytes exactly', async () => {
    const result = await defringePixels(fixture(), 7, 1, { radius: 2 }, noYield)
    expect(result).toMatchObject({
      radius: 2,
      windowSize: 5,
      opaquePixels: 3,
      semiTransparentPixels: 2,
      resolvedPixels: 2,
      unresolvedPixels: 0,
      modifiedPixels: 2,
      clearedHiddenPixels: 2,
      operations: 175,
    })
    expect(pixel(result.data, 7, 1, 0)).toEqual([150, 100, 50, 128])
    expect(pixel(result.data, 7, 4, 0)).toEqual([100, 50, 128, 200])
    expect(result.data[3]).toBe(255)
    expect(result.data[7]).toBe(128)
    expect(result.data[19]).toBe(200)
    expect(result.data[23]).toBe(0)
  })

  it('normalizes API patches with warnings and strictly rejects invalid radius/limits', async () => {
    expect(normalizeDefringeConfig(undefined)).toEqual({ config: DEFAULT_DEFRINGE_CONFIG, warnings: [] })
    expect(normalizeDefringeConfig('bad')).toMatchObject({
      config: DEFAULT_DEFRINGE_CONFIG,
      warnings: [{ field: 'config', reason: 'expected-object' }],
    })
    expect(normalizeDefringeConfig({ radius: 4 })).toEqual({ config: { radius: 4 }, warnings: [] })
    expect(normalizeDefringeConfig({ radius: 0 })).toEqual({
      config: { radius: 1 },
      warnings: [{ field: 'radius', reason: 'expected-integer-1-8' }],
    })
    expect(normalizeDefringeConfig({ radius: MAX_DEFRINGE_RADIUS + 1 })).toEqual({
      config: { radius: 1 },
      warnings: [{ field: 'radius', reason: 'expected-integer-1-8' }],
    })
    expect(parseDefringeConfig(undefined)).toEqual(DEFAULT_DEFRINGE_CONFIG)
    for (const bad of ['bad', { radius: 0 }, { radius: 2.5 }, { radius: 9 }]) {
      expect(() => parseDefringeConfig(bad), JSON.stringify(bad)).toThrowError(expect.objectContaining({ code: 'DEFRINGE-1001' }))
    }
    await expect(defringePixels(fixture(), 7, 1, { radius: 9 }, noYield)).rejects.toMatchObject({ code: 'DEFRINGE-1001' })
    await expect(defringePixels(new Uint8ClampedArray(4), 0, 1, undefined, noYield)).rejects.toMatchObject({ code: 'DEFRINGE-1001' })
    await expect(defringePixels(new Uint8ClampedArray(3), 1, 1, undefined, noYield)).rejects.toMatchObject({ code: 'DEFRINGE-1001' })
    await expect(
      defringePixels(new Uint8ClampedArray((MAX_DEFRINGE_EDGE + 1) * 4), MAX_DEFRINGE_EDGE + 1, 1, undefined, noYield),
    ).rejects.toMatchObject({ code: 'DEFRINGE-1004' })
    expect(MAX_DEFRINGE_PIXELS).toBe(4_000_000)
    // 4096*4096 pixels at radius 8 = 4.8B operations, over the 64M budget.
    const tooManyOperations = { width: 4096, height: 4096, data: new Uint8ClampedArray(16) }
    await expect(defringePixels(tooManyOperations.data, 4096, 4096, { radius: 8 }, noYield)).rejects.toMatchObject({ code: 'DEFRINGE-1004' })
  })

  it('is deterministic, yields and supports cancellation', async () => {
    const source = new Uint8ClampedArray(40 * 20 * 4)
    for (let index = 0; index < 40 * 20; index += 1) {
      const at = index * 4
      source[at] = index % 2 ? 240 : 20
      source[at + 1] = 120
      source[at + 2] = index % 2 ? 10 : 200
      source[at + 3] = index % 5 === 0 ? 255 : 128
    }
    let yields = 0
    const a = await defringePixels(source, 40, 20, { radius: 1 }, { yieldEvery: async () => { yields += 1 } })
    const b = await defringePixels(source, 40, 20, { radius: 1 }, noYield)
    expect(Array.from(a.data)).toEqual(Array.from(b.data))
    expect(yields).toBeGreaterThan(0)

    let cancel = false
    await expect(
      defringePixels(source, 40, 20, { radius: 1 }, {
        shouldCancel: () => cancel,
        yieldEvery: async () => {
          yields += 1
          cancel = true
        },
      }),
    ).rejects.toMatchObject({ code: 'DEFRINGE-9001' })
  })
})
