import { describe, expect, it } from 'vitest'

import {
  DEFAULT_LEVELS_CONFIG,
  LEVELS_GAMMA_MAX,
  LEVELS_GAMMA_MIN,
  MAX_LEVELS_EDGE,
  MAX_LEVELS_PIXELS,
  levelsLut,
  levelsPixels,
  normalizeLevelsConfig,
  parseLevelsConfig,
} from './levels'

const noYield = { yieldEvery: async () => undefined }

function pixel(data: Uint8ClampedArray, width: number, x: number, y: number): number[] {
  const at = (y * width + x) * 4
  return Array.from(data.subarray(at, at + 4))
}

function pixels(list: number[][]): Uint8ClampedArray {
  return new Uint8ClampedArray(list.flat())
}

describe('levels and histogram mapping', () => {
  it('uses explicit clamp, gamma and rounded output formula with identity defaults', () => {
    expect(DEFAULT_LEVELS_CONFIG).toEqual({ inputMin: 0, inputMax: 255, outputMin: 0, outputMax: 255, gamma: 1 })
    const identity = levelsLut(DEFAULT_LEVELS_CONFIG)
    expect(Array.from(identity)).toEqual(Array.from({ length: 256 }, (_, index) => index))

    const lut = levelsLut({ inputMin: 100, inputMax: 150, outputMin: 10, outputMax: 210, gamma: 2 })
    expect(lut[0]).toBe(10)
    expect(lut[99]).toBe(10)
    expect(lut[100]).toBe(10)
    // (125-100)/(150-100)=0.5; sqrt(0.5)=0.707106...; 10+200*0.707106...=151.421... -> 151.
    expect(lut[125]).toBe(151)
    expect(lut[149]).toBe(208)
    expect(lut[150]).toBe(210)
    expect(lut[255]).toBe(210)

    const dark = levelsLut({ inputMin: 0, inputMax: 255, outputMin: 0, outputMax: 255, gamma: 0.5 })
    // 128/255 ~= 0.50196; squared ~= 0.25196; *255 = 64.25 -> 64.
    expect(dark[128]).toBe(64)
    // Equal output endpoints are legal and collapse every input to that constant.
    expect(Array.from(levelsLut({ inputMin: 20, inputMax: 40, outputMin: 77, outputMax: 77, gamma: 3 }))).toEqual(Array(256).fill(77))
  })

  it('preserves alpha, clears hidden transparent RGB and counts modified pixels', async () => {
    const source = pixels([
      [0, 0, 0, 255],
      [128, 64, 32, 255],
      [255, 255, 255, 255],
      [99, 88, 77, 0],
      [128, 64, 32, 128],
    ])
    const result = await levelsPixels(source, 5, 1, { inputMin: 50, inputMax: 200, outputMin: 10, outputMax: 240, gamma: 1 }, noYield)
    expect(result).toMatchObject({
      width: 5,
      height: 1,
      totalPixels: 5,
      transparentPixels: 1,
      partialAlphaPixels: 1,
      clearedHiddenPixels: 1,
      operations: 20,
      config: { inputMin: 50, inputMax: 200, outputMin: 10, outputMax: 240, gamma: 1 },
    })
    // 0 clamps to 10; (128-50)/150*230+10=129.6 -> 130; (64-50)/150*230+10=31.466 -> 31; 32 -> 44.4 -> 44.
    expect(pixel(result.data, 5, 0, 0)).toEqual([10, 10, 10, 255])
    expect(pixel(result.data, 5, 1, 0)).toEqual([130, 31, 10, 255])
    expect(pixel(result.data, 5, 2, 0)).toEqual([240, 240, 240, 255])
    expect(pixel(result.data, 5, 3, 0)).toEqual([0, 0, 0, 0])
    expect(pixel(result.data, 5, 4, 0)).toEqual([130, 31, 10, 128])
    expect(result.modifiedPixels).toBe(4)
    // Input buffer is untouched.
    expect(Array.from(source.subarray(12, 16))).toEqual([99, 88, 77, 0])
  })

  it('normalizes API patches with warnings and strictly rejects illegal ranges and extremes in processing', async () => {
    expect(normalizeLevelsConfig(undefined)).toEqual({ config: DEFAULT_LEVELS_CONFIG, warnings: [] })
    expect(normalizeLevelsConfig('bad')).toMatchObject({
      config: DEFAULT_LEVELS_CONFIG,
      warnings: [{ field: 'config', reason: 'expected-object' }],
    })
    expect(normalizeLevelsConfig({ inputMin: 20, inputMax: 220, outputMin: 5, outputMax: 250, gamma: 1.8 })).toEqual({
      config: { inputMin: 20, inputMax: 220, outputMin: 5, outputMax: 250, gamma: 1.8 },
      warnings: [],
    })
    expect(
      normalizeLevelsConfig({ inputMin: 300, inputMax: 10.5, outputMin: 40, outputMax: 20, gamma: LEVELS_GAMMA_MAX + 1 }),
    ).toEqual({
      config: { inputMin: 0, inputMax: 255, outputMin: 0, outputMax: 255, gamma: 1 },
      warnings: [
        { field: 'inputMin', reason: 'expected-integer-0-255' },
        { field: 'inputMax', reason: 'expected-integer-0-255' },
        { field: 'gamma', reason: `expected-${LEVELS_GAMMA_MIN}-${LEVELS_GAMMA_MAX}` },
        { field: 'outputRange', reason: 'expected-outputMin-lte-outputMax' },
      ],
    })
    expect(normalizeLevelsConfig({ inputMin: 200, inputMax: 100 }, { inputMin: 10, inputMax: 240, outputMin: 0, outputMax: 255, gamma: 1 })).toEqual({
      config: { inputMin: 10, inputMax: 240, outputMin: 0, outputMax: 255, gamma: 1 },
      warnings: [{ field: 'inputRange', reason: 'expected-inputMin-lt-inputMax' }],
    })

    expect(parseLevelsConfig(undefined)).toEqual(DEFAULT_LEVELS_CONFIG)
    for (const bad of [
      'bad',
      { inputMin: -1 },
      { inputMax: 256 },
      { outputMin: 1.5 },
      { outputMax: Number.NaN },
      { gamma: 0 },
      { gamma: LEVELS_GAMMA_MAX + 0.1 },
      { inputMin: 100, inputMax: 100 },
      { inputMin: 200, inputMax: 100 },
      { outputMin: 200, outputMax: 100 },
    ]) {
      expect(() => parseLevelsConfig(bad), JSON.stringify(bad)).toThrowError(expect.objectContaining({ code: 'LEVELS-1001' }))
    }
    await expect(
      levelsPixels(pixels([[128, 128, 128, 255]]), 1, 1, { inputMin: 100, inputMax: 100 }, noYield),
    ).rejects.toMatchObject({ code: 'LEVELS-1001' })
    await expect(
      levelsPixels(pixels([[128, 128, 128, 255]]), 1, 1, { gamma: 0 }, noYield),
    ).rejects.toMatchObject({ code: 'LEVELS-1001' })
  })

  it('rejects invalid buffers/dimensions, enforces limits, and supports cancellation plus yields', async () => {
    await expect(levelsPixels(new Uint8ClampedArray(4), 0, 1, undefined, noYield)).rejects.toMatchObject({ code: 'LEVELS-1001' })
    await expect(levelsPixels(new Uint8ClampedArray(3), 1, 1, undefined, noYield)).rejects.toMatchObject({ code: 'LEVELS-1001' })
    await expect(
      levelsPixels(new Uint8ClampedArray(MAX_LEVELS_EDGE * 4), MAX_LEVELS_EDGE + 1, 1, undefined, noYield),
    ).rejects.toMatchObject({ code: 'LEVELS-1004' })
    expect(MAX_LEVELS_PIXELS).toBe(4_000_000)

    const source = pixels(Array.from({ length: 40 * 20 }, (_, index) => [index % 256, 255 - (index % 256), 100, 255]))
    let yields = 0
    const a = await levelsPixels(source, 40, 20, DEFAULT_LEVELS_CONFIG, { yieldEvery: async () => { yields += 1 } })
    const b = await levelsPixels(source, 40, 20, DEFAULT_LEVELS_CONFIG, noYield)
    expect(Array.from(a.data)).toEqual(Array.from(b.data))
    expect(yields).toBeGreaterThan(0)

    let cancel = false
    await expect(
      levelsPixels(source, 40, 20, DEFAULT_LEVELS_CONFIG, {
        shouldCancel: () => cancel,
        yieldEvery: async () => {
          yields += 1
          cancel = true
        },
      }),
    ).rejects.toMatchObject({ code: 'LEVELS-9001' })
  })
})
