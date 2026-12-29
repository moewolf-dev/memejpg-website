import { describe, expect, it } from 'vitest'

import {
  DITHER_BAYER4,
  DITHER_LEVELS,
  DITHER_MODES,
  DITHER_SEMANTICS,
  DEFAULT_DITHER_CONFIG,
  MAX_DITHER_PIXELS,
  ditherPixels,
  normalizeDitherConfig,
} from './dither'

function rgba(pixels: number[][]): Uint8ClampedArray {
  return new Uint8ClampedArray(pixels.flat())
}
function pixel(data: Uint8ClampedArray, width: number, x: number, y: number): number[] {
  const at = (y * width + x) * 4
  return Array.from(data.subarray(at, at + 4))
}
const noYield = { yieldEvery: async () => undefined }
const palettes: Record<number, number[]> = {
  2: [0, 255],
  4: [0, 85, 170, 255],
  8: [0, 36, 73, 109, 146, 182, 219, 255],
}
function expectedBayer(luma: number, levels: number, x: number, y: number): number {
  const palette = palettes[levels]
  const spread = 255 / (levels - 1)
  const offset = (DITHER_BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5
  const value = luma + offset * spread
  let best = palette[0]
  for (const candidate of palette) if (Math.abs(value - candidate) < Math.abs(value - best)) best = candidate
  return best
}

describe('ditherPixels', () => {
  it('exposes fixed configuration, Bayer matrix and unified 2/4/8-level palettes', async () => {
    expect(DEFAULT_DITHER_CONFIG).toEqual({ mode: 'floyd-steinberg', levels: 2 })
    expect(DITHER_MODES).toEqual(['bayer', 'floyd-steinberg'])
    expect(DITHER_LEVELS).toEqual([2, 4, 8])
    expect(DITHER_BAYER4).toEqual([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5])
    expect(DITHER_SEMANTICS).toContain('two-row')
    for (const levels of DITHER_LEVELS) {
      const out = await ditherPixels(rgba([[128, 128, 128, 255]]), 1, 1, { mode: 'bayer', levels }, noYield)
      expect(palettes[levels]).toContain(out.data[0])
    }
  })

  it('matches the fixed 4x4 Bayer matrix from the top-left origin and is deterministic', async () => {
    const width = 6
    const height = 5
    const input = Array.from({ length: width * height }, () => [128, 128, 128, 255])
    const first = await ditherPixels(rgba(input), width, height, { mode: 'bayer', levels: 4 }, noYield)
    const second = await ditherPixels(rgba(input), width, height, { mode: 'bayer', levels: 4 }, noYield)
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const expected = expectedBayer(128, 4, x, y)
        expect(pixel(first.data, width, x, y)).toEqual([expected, expected, expected, 255])
        expect(pixel(second.data, width, x, y)).toEqual([expected, expected, expected, 255])
      }
    }
    // Explicit origin check: top-left uses matrix[0] = 0 (value 85), next uses matrix[1] = 8 (value 170).
    expect(pixel(first.data, width, 0, 0)).toEqual([85, 85, 85, 255])
    expect(pixel(first.data, width, 1, 0)).toEqual([170, 170, 170, 255])
    expect(pixel(first.data, width, 4, 4)).toEqual([expectedBayer(128, 4, 4, 4)].flatMap((v) => [v, v, v, 255]))
  })

  it('applies deterministic Floyd-Steinberg 7/3/5/1 / 16 neighbour errors and differs from Bayer', async () => {
    // Independent reference for a 2x2 opaque gray ramp; palette 2.
    const input = [
      [100, 100, 100, 255], [100, 100, 100, 255],
      [100, 100, 100, 255], [100, 100, 100, 255],
    ]
    const fs = await ditherPixels(rgba(input), 2, 2, { mode: 'floyd-steinberg', levels: 2 }, noYield)
    // (0,0): 100 -> 0, error 100; (1,0): 100 + 100*7/16 = 143.75 -> 255, error -111.25
    expect(pixel(fs.data, 2, 0, 0)).toEqual([0, 0, 0, 255])
    expect(pixel(fs.data, 2, 1, 0)).toEqual([255, 255, 255, 255])
    // (0,1): 100 + 100*3/16 + (-111.25)*0 = 118.75 -> 0, error 118.75
    expect(pixel(fs.data, 2, 0, 1)).toEqual([0, 0, 0, 255])
    // (1,1): 100 + 100*1/16 + (-111.25)*5/16 + 118.75*0 = 71.484375 -> 0
    expect(pixel(fs.data, 2, 1, 1)).toEqual([0, 0, 0, 255])
    const again = await ditherPixels(rgba(input), 2, 2, { mode: 'floyd-steinberg', levels: 2 }, noYield)
    expect(Array.from(again.data)).toEqual(Array.from(fs.data))

    // Gradient + same config: two modes differ (Bayer has no state; FS diffuses).
    const gradient = Array.from({ length: 8 * 4 }, (_, i) => {
      const v = (i % 8) * 32
      return [v, v, v, 255]
    })
    const bayer = await ditherPixels(rgba(gradient), 8, 4, { mode: 'bayer', levels: 2 }, noYield)
    const fsGrad = await ditherPixels(rgba(gradient), 8, 4, { mode: 'floyd-steinberg', levels: 2 }, noYield)
    expect(Array.from(bayer.data)).not.toEqual(Array.from(fsGrad.data))
  })

  it('preserves alpha, zeroes alpha=0 hidden RGB, ignores hidden RGB and never propagates into transparent pixels', async () => {
    const semi = [
      [100, 100, 100, 255], [100, 100, 100, 255],
      [100, 100, 100, 128], [100, 100, 100, 1],
    ]
    const out = await ditherPixels(rgba(semi), 2, 2, { mode: 'bayer', levels: 2 }, noYield)
    expect(pixel(out.data, 2, 0, 1)[3]).toBe(128)
    expect(pixel(out.data, 2, 1, 1)[3]).toBe(1)
    expect(pixel(out.data, 2, 0, 0)[3]).toBe(255)

    // Alpha=0 pixels stay [0,0,0,0] in both modes and hidden RGB never changes visible output.
    const hiddenA = rgba([
      [100, 100, 100, 255], [255, 0, 0, 0],
      [100, 100, 100, 255], [0, 0, 255, 0],
    ])
    const hiddenB = rgba([
      [100, 100, 100, 255], [0, 0, 0, 0],
      [100, 100, 100, 255], [0, 0, 0, 0],
    ])
    for (const mode of DITHER_MODES) {
      const a = await ditherPixels(hiddenA, 2, 2, { mode, levels: 2 }, noYield)
      const b = await ditherPixels(hiddenB, 2, 2, { mode, levels: 2 }, noYield)
      expect(Array.from(a.data)).toEqual(Array.from(b.data))
      expect(pixel(a.data, 2, 1, 0)).toEqual([0, 0, 0, 0])
      expect(pixel(a.data, 2, 1, 1)).toEqual([0, 0, 0, 0])
    }
  })

  it('normalizes mode/levels, enforces limits/pixels, yields per rows and honours cancellation', async () => {
    expect(normalizeDitherConfig('bad')).toMatchObject({
      config: { mode: 'floyd-steinberg', levels: 2 },
      warnings: [{ field: 'config', reason: 'expected-object' }],
    })
    expect(normalizeDitherConfig({ mode: 'atkinson', levels: 3 })).toMatchObject({
      config: { mode: 'floyd-steinberg', levels: 2 },
      warnings: [
        { field: 'mode', reason: 'expected-bayer-or-floyd-steinberg' },
        { field: 'levels', reason: 'expected-2-4-8' },
      ],
    })
    expect(normalizeDitherConfig({ mode: 'bayer', levels: '8' }).config).toEqual({ mode: 'bayer', levels: 8 })

    await expect(ditherPixels(new Uint8ClampedArray(4), 0, 1, {}, noYield)).rejects.toMatchObject({ code: 'DITHER-1001' })
    await expect(ditherPixels(new Uint8ClampedArray(4), 1.5, 1, {}, noYield)).rejects.toMatchObject({ code: 'DITHER-1001' })
    await expect(ditherPixels(new Uint8ClampedArray(3), 1, 1, {}, noYield)).rejects.toMatchObject({ code: 'DITHER-1001' })
    await expect(ditherPixels(new Uint8ClampedArray(4), 8193, 1, {}, noYield)).rejects.toMatchObject({ code: 'DITHER-1004' })
    await expect(ditherPixels(new Uint8ClampedArray(4), 2000, 2001, {}, noYield)).rejects.toMatchObject({ code: 'DITHER-1004' })
    expect(MAX_DITHER_PIXELS).toBe(4_000_000)

    const height = 36
    const strip = new Uint8ClampedArray(height * 4).fill(255)
    await expect(ditherPixels(strip, 1, height, { mode: 'bayer' }, { shouldCancel: () => true })).rejects.toMatchObject({ code: 'DITHER-9001' })
    let yields = 0
    const ok = await ditherPixels(strip, 1, height, { mode: 'bayer' }, { yieldEvery: async () => { yields += 1 } })
    expect(yields).toBe(2)
    expect(ok.data.length).toBe(strip.length)

    let yieldsBeforeCancel = 0
    let calls = 0
    await expect(
      ditherPixels(strip, 1, height, { mode: 'floyd-steinberg' }, {
        shouldCancel: () => { calls += 1; return yieldsBeforeCancel > 0 },
        yieldEvery: async () => { yieldsBeforeCancel += 1 },
      }),
    ).rejects.toMatchObject({ code: 'DITHER-9001' })
    expect(calls).toBeGreaterThanOrEqual(2)
  })
})
