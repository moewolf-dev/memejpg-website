import { describe, expect, it } from 'vitest'

import {
  CLAHE_MAX_TILES,
  CLAHE_MIN_CLIP,
  CLAHE_MAX_CLIP,
  DEFAULT_CLAHE_CONFIG,
  MAX_CLAHE_OPERATIONS,
  clahePixels,
  normalizeClaheConfig,
} from './clahe'
import { equalizeHistogramPixels } from './histogram-equalize'

const noYield = { yieldEvery: async () => undefined }
const rgba = (rows: number[][], alpha = 255): Uint8ClampedArray => new Uint8ClampedArray(rows.flat().flatMap((v) => [v, v, v, alpha]))
const pixel = (data: Uint8ClampedArray, width: number, x: number, y: number) => Array.from(data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4))

function reflect101(index: number, size: number): number {
  if (size === 1) return 0
  const period = 2 * (size - 1)
  const m = index % period
  return m < size ? m : period - m
}

// Independent oracle of the documented CLAHE definition.
function expectedClahe(
  luminance: number[][],
  width: number,
  height: number,
  clipLimit: number,
  tiles: number,
  alpha: number[][] = Array.from({ length: height }, () => Array(width).fill(255)),
): number[][] {
  const tileW = Math.ceil(width / tiles)
  const tileH = Math.ceil(height / tiles)
  const luts = new Uint8Array(tiles * tiles * 256)
  for (let tile = 0; tile < tiles * tiles; tile += 1) {
    const ty = Math.floor(tile / tiles)
    const tx = tile % tiles
    const hist = new Array<number>(256).fill(0)
    let n = 0
    const seen = new Set<number>()
    for (let yy = 0; yy < tileH; yy += 1) {
      const gy = ty * tileH + yy
      const sy = gy < height ? gy : reflect101(gy, height)
      for (let xx = 0; xx < tileW; xx += 1) {
        const gx = tx * tileW + xx
        const sx = gx < width ? gx : reflect101(gx, width)
        if (alpha[sy][sx] === 0) continue
        const l = Math.round(0.2126 * luminance[sy][sx] + 0.7152 * luminance[sy][sx] + 0.0722 * luminance[sy][sx])
        hist[l] += 1
        n += 1
        seen.add(l)
      }
    }
    const off = tile * 256
    if (n === 0 || seen.size === 1) {
      for (let i = 0; i < 256; i += 1) luts[off + i] = i
      continue
    }
    const cap = Math.max(1, Math.floor((clipLimit * n) / 256))
    let clipped = 0
    for (let i = 0; i < 256; i += 1) {
      if (hist[i] > cap) {
        clipped += hist[i] - cap
        hist[i] = cap
      }
    }
    const batch = Math.floor(clipped / 256)
    const residual = clipped - batch * 256
    for (let i = 0; i < 256; i += 1) hist[i] += batch
    if (residual) {
      const step = Math.max(Math.floor(256 / residual), 1)
      for (let i = 0, left = residual; left > 0; i += step, left -= 1) hist[i] += 1
    }
    let sum = 0
    for (let i = 0; i < 256; i += 1) {
      sum += hist[i]
      luts[off + i] = Math.round((sum * 255) / n)
    }
  }
  const result: number[][] = []
  for (let y = 0; y < height; y += 1) {
    const fy = (y + 0.5) / tileH - 0.5
    const f = Math.floor(fy)
    const wy = fy - f
    const ty0 = Math.max(0, Math.min(tiles - 1, f))
    const ty1 = Math.max(0, Math.min(tiles - 1, f + 1))
    for (let x = 0; x < width; x += 1) {
      const a = alpha[y][x]
      if (a === 0) {
        result.push([0, 0, 0, 0])
        continue
      }
      const fx = (x + 0.5) / tileW - 0.5
      const g = Math.floor(fx)
      const wx = fx - g
      const tx0 = Math.max(0, Math.min(tiles - 1, g))
      const tx1 = Math.max(0, Math.min(tiles - 1, g + 1))
      const l = Math.round(0.2126 * luminance[y][x] + 0.7152 * luminance[y][x] + 0.0722 * luminance[y][x])
      const t0 = luts[(ty0 * tiles + tx0) * 256 + l]
      const t1 = luts[(ty0 * tiles + tx1) * 256 + l]
      const b0 = luts[(ty1 * tiles + tx0) * 256 + l]
      const b1 = luts[(ty1 * tiles + tx1) * 256 + l]
      const value = Math.round((t0 * (1 - wx) + t1 * wx) * (1 - wy) + (b0 * (1 - wx) + b1 * wx) * wy)
      result.push([value, value, value, a])
    }
  }
  return result
}

describe('clahePixels', () => {
  it('normalizes clipLimit/tiles and exposes fixed defaults and ranges', () => {
    expect(DEFAULT_CLAHE_CONFIG).toEqual({ clipLimit: 2, tiles: 8 })
    expect([CLAHE_MIN_CLIP, CLAHE_MAX_CLIP, CLAHE_MAX_TILES]).toEqual([1, 10, 16])
    expect(normalizeClaheConfig(undefined)).toEqual({ config: { clipLimit: 2, tiles: 8 }, warnings: [] })
    expect(normalizeClaheConfig('bad')).toMatchObject({
      config: { clipLimit: 2, tiles: 8 },
      warnings: [{ field: 'config', reason: 'expected-object' }],
    })
    expect(normalizeClaheConfig({ clipLimit: 3.5, tiles: 4 })).toEqual({
      config: { clipLimit: 3.5, tiles: 4 },
      warnings: [],
    })
    expect(normalizeClaheConfig({ clipLimit: 0, tiles: 2.5 }, { clipLimit: 4, tiles: 2 })).toEqual({
      config: { clipLimit: 4, tiles: 2 },
      warnings: [
        { field: 'clipLimit', reason: 'expected-1-10' },
        { field: 'tiles', reason: 'expected-integer-2-16' },
      ],
    })
    expect(normalizeClaheConfig({ clipLimit: 11, tiles: 17 })).toEqual({
      config: { clipLimit: 2, tiles: 8 },
      warnings: [
        { field: 'clipLimit', reason: 'expected-1-10' },
        { field: 'tiles', reason: 'expected-integer-2-16' },
      ],
    })
  })

  it('clips tile histograms, redistributes excess deterministically and differs from global equalization', async () => {
    const rows = [
      [0, 1, 0, 1],
      [255, 255, 255, 255],
      [0, 1, 0, 1],
      [255, 255, 255, 255],
    ]
    const input = rgba(rows)
    const result = await clahePixels(input, 4, 4, { clipLimit: 2, tiles: 2 }, noYield)
    const lum = rows
    const exp = expectedClahe(lum, 4, 4, 2, 2)
    for (let y = 0; y < 4; y += 1) {
      for (let x = 0; x < 4; x += 1) expect(pixel(result.data, 4, x, y)).toEqual(exp[y * 4 + x])
    }
    // Tile = [0,1,255,255], N=4, cap=1: excess 1 goes to bin 0 -> CDF(0)=2/4*255=128, CDF(1)=3*255/4=191.
    expect(pixel(result.data, 4, 0, 0)).toEqual([128, 128, 128, 255])
    expect(pixel(result.data, 4, 1, 0)).toEqual([191, 191, 191, 255])
    expect(pixel(result.data, 4, 0, 1)).toEqual([255, 255, 255, 255])
    expect(result).toMatchObject({ width: 4, height: 4, clipLimit: 2, tiles: 2, tileWidth: 2, tileHeight: 2, operations: 4 * 4 * 8 + 4 * 256 })

    const global = await equalizeHistogramPixels(input, 4, 4, noYield)
    expect(pixel(global.data, 4, 0, 0)).toEqual([0, 0, 0, 255])
    expect(pixel(global.data, 4, 1, 0)).toEqual([85, 85, 85, 255])
    expect(Array.from(result.data)).not.toEqual(Array.from(global.data))
  })

  it('bilinearly blends adjacent tile LUT centers and clamps edges exactly', async () => {
    const rows = [
      [0, 0, 0, 1],
      [0, 0, 255, 255],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ]
    const result = await clahePixels(rgba(rows), 4, 4, { clipLimit: 2, tiles: 2 }, noYield)
    const exp = expectedClahe(rows, 4, 4, 2, 2)
    for (let y = 0; y < 4; y += 1) {
      for (let x = 0; x < 4; x += 1) expect(pixel(result.data, 4, x, y)).toEqual(exp[y * 4 + x])
    }
    // Left tile is uniform (identity); top-right [0,1,255,255] has LUT(0)=128.
    // Top row: x=1 is 75% left + 25% right = 32; x=2 is 25% left + 75% right = 96; x=3 clamps to right and uses LUT(1)=191.
    expect(pixel(result.data, 4, 0, 0)).toEqual([0, 0, 0, 255])
    expect(pixel(result.data, 4, 1, 0)).toEqual([32, 32, 32, 255])
    expect(pixel(result.data, 4, 2, 0)).toEqual([96, 96, 96, 255])
    expect(pixel(result.data, 4, 3, 0)).toEqual([191, 191, 191, 255])
  })

  it('handles odd dimensions, reflected tile padding, empty/uniform tiles and transparency', async () => {
    const width = 7
    const height = 5
    const rows = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => ((x * 37 + y * 61) % 256)))
    const odd = await clahePixels(rgba(rows), width, height, { clipLimit: 2, tiles: 2 }, noYield)
    const expOdd = expectedClahe(rows, width, height, 2, 2)
    for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) expect(pixel(odd.data, width, x, y)).toEqual(expOdd[y * width + x])
    expect(odd).toMatchObject({ width, height, tileWidth: 4, tileHeight: 3, tiles: 2 })

    const empty = await clahePixels(new Uint8ClampedArray(3 * 2 * 4), 3, 2, DEFAULT_CLAHE_CONFIG, noYield)
    expect(Array.from(empty.data)).toEqual(new Array(3 * 2 * 4).fill(0))

    const uniform = await clahePixels(rgba([[123, 123], [123, 123]]), 2, 2, { clipLimit: 2, tiles: 2 }, noYield)
    for (let y = 0; y < 2; y += 1) for (let x = 0; x < 2; x += 1) expect(pixel(uniform.data, 2, x, y)).toEqual([123, 123, 123, 255])

    // Hidden RGB in alpha=0 pixels is ignored; semi-transparent pixels count normally with alpha preserved.
    const withHidden = new Uint8ClampedArray([
      100, 100, 100, 255, 255, 0, 0, 0, 80, 80, 80, 128,
      0, 0, 255, 0, 160, 160, 160, 255, 80, 80, 80, 1,
    ])
    const withoutHidden = new Uint8ClampedArray(withHidden)
    withoutHidden.set([0, 0, 0, 0], 4)
    withoutHidden.set([0, 0, 0, 0], 12)
    const a = await clahePixels(withHidden, 3, 2, { clipLimit: 2, tiles: 2 }, noYield)
    const b = await clahePixels(withoutHidden, 3, 2, { clipLimit: 2, tiles: 2 }, noYield)
    expect(Array.from(a.data)).toEqual(Array.from(b.data))
    expect(pixel(a.data, 3, 1, 0)).toEqual([0, 0, 0, 0])
    expect(pixel(a.data, 3, 0, 1)).toEqual([0, 0, 0, 0])
    expect(pixel(a.data, 3, 2, 0)[3]).toBe(128)
    expect(pixel(a.data, 3, 2, 1)[3]).toBe(1)
  })

  it('keeps non-endpoint semi-transparent pixels in tile statistics with exact output, preserved alpha and cleared hidden RGB', async () => {
    const raw = new Uint8ClampedArray([
      127, 127, 127, 255, 80, 80, 80, 128, 255, 0, 0, 0, 0, 0, 0, 1,
      127, 127, 127, 255, 0, 0, 0, 128, 0, 0, 255, 0, 255, 255, 255, 1,
    ])
    const result = await clahePixels(raw, 4, 2, { clipLimit: 2, tiles: 2 }, noYield)
    const luminance = [
      [127, 80, 0, 0],
      [127, 0, 0, 255],
    ]
    const alpha = [
      [255, 128, 0, 1],
      [255, 128, 0, 1],
    ]
    const expected = expectedClahe(luminance, 4, 2, 2, 2, alpha)
    for (let y = 0; y < 2; y += 1) {
      for (let x = 0; x < 4; x += 1) expect(pixel(result.data, 4, x, y)).toEqual(expected[y * 4 + x])
    }
    // Non-endpoint semi-transparent 80@128 shares tile statistics with opaque 127; output 96@128 is exact at the kernel.
    expect(pixel(result.data, 4, 0, 0)).toEqual([255, 255, 255, 255])
    expect(pixel(result.data, 4, 1, 0)).toEqual([116, 116, 116, 128])
    expect(pixel(result.data, 4, 1, 1)).toEqual([96, 96, 96, 128])
    expect(pixel(result.data, 4, 3, 0)).toEqual([0, 0, 0, 1])
    expect(pixel(result.data, 4, 3, 1)).toEqual([255, 255, 255, 1])
    expect(pixel(result.data, 4, 2, 0)).toEqual([0, 0, 0, 0])
    expect(pixel(result.data, 4, 2, 1)).toEqual([0, 0, 0, 0])

    const cleaned = new Uint8ClampedArray(raw)
    cleaned.set([0, 0, 0, 0], 2 * 4)
    cleaned.set([0, 0, 0, 0], 6 * 4)
    const cleanResult = await clahePixels(cleaned, 4, 2, { clipLimit: 2, tiles: 2 }, noYield)
    expect(Array.from(result.data)).toEqual(Array.from(cleanResult.data))
    expect(pixel(result.data, 4, 2, 0)).toEqual([0, 0, 0, 0])
    expect(pixel(result.data, 4, 2, 1)).toEqual([0, 0, 0, 0])
  })

  it('enforces limits/bad input, yields per tile/row group and honours cancellation', async () => {
    await expect(clahePixels(new Uint8ClampedArray(4), 0, 1, DEFAULT_CLAHE_CONFIG, noYield)).rejects.toMatchObject({ code: 'CLAHE-1001' })
    await expect(clahePixels(new Uint8ClampedArray(4), Number.NaN, 1, DEFAULT_CLAHE_CONFIG, noYield)).rejects.toMatchObject({ code: 'CLAHE-1001' })
    await expect(clahePixels(new Uint8ClampedArray(4), Number.POSITIVE_INFINITY, 1, DEFAULT_CLAHE_CONFIG, noYield)).rejects.toMatchObject({ code: 'CLAHE-1001' })
    await expect(clahePixels(new Uint8ClampedArray(4), 1.5, 1, DEFAULT_CLAHE_CONFIG, noYield)).rejects.toMatchObject({ code: 'CLAHE-1001' })
    await expect(clahePixels(new Uint8ClampedArray(3), 1, 1, DEFAULT_CLAHE_CONFIG, noYield)).rejects.toMatchObject({ code: 'CLAHE-1001' })
    await expect(clahePixels(new Uint8ClampedArray(4), 8193, 1, DEFAULT_CLAHE_CONFIG, noYield)).rejects.toMatchObject({ code: 'CLAHE-1004' })
    await expect(clahePixels(new Uint8ClampedArray(4), 2000, 2001, DEFAULT_CLAHE_CONFIG, noYield)).rejects.toMatchObject({ code: 'CLAHE-1004' })
    await expect(clahePixels(new Uint8ClampedArray(4), 2000, 2000, { clipLimit: 2, tiles: 2 }, noYield)).rejects.toMatchObject({ code: 'CLAHE-1004' })
    expect(MAX_CLAHE_OPERATIONS).toBe(32_000_000)

    const strip = new Uint8ClampedArray(36 * 4).fill(255)
    let yields = 0
    const ok = await clahePixels(strip, 1, 36, { clipLimit: 2, tiles: 2 }, { yieldEvery: async () => { yields += 1 } })
    expect(yields).toBe(2)
    expect(ok.data.length).toBe(strip.length)

    let cancelYields = 0
    await expect(
      clahePixels(strip, 1, 36, { clipLimit: 2, tiles: 2 }, {
        shouldCancel: () => cancelYields > 0,
        yieldEvery: async () => { cancelYields += 1 },
      }),
    ).rejects.toMatchObject({ code: 'CLAHE-9001' })
    expect(cancelYields).toBe(1)
  })
})
