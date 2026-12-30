import { describe, expect, it } from 'vitest'

import { DEFAULT_WARP_POLAR_CONFIG, MAX_POLAR_OUTPUT_PIXELS, normalizeWarpPolarConfig, warpPolarPixels } from './warp-polar'

const noYield = { yieldEvery: async () => undefined }

function pixel(image: { width: number; data: Uint8ClampedArray }, x: number, y: number): number[] {
  const at = (y * image.width + x) * 4
  return Array.from(image.data.subarray(at, at + 4))
}

function fixture9x9(): Uint8ClampedArray {
  const width = 9
  const height = 9
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i += 1) data.set([10, 10, 10, 255], i * 4)
  const set = (x: number, y: number, rgba: number[]) => data.set(rgba, (y * width + x) * 4)
  set(4, 4, [255, 255, 255, 255]) // center
  set(6, 4, [255, 0, 0, 255]) // radius 2, angle 0 (+X)
  set(8, 4, [200, 0, 0, 0]) // radius 4, hidden transparent RGB
  set(4, 6, [1, 2, 3, 77]) // radius 2, angle pi/2, partial alpha
  set(4, 8, [0, 255, 0, 255]) // radius 4, angle pi/2 (+Y down)
  set(0, 4, [0, 0, 255, 255]) // radius 4, angle pi (-X)
  set(4, 0, [255, 255, 0, 255]) // radius 4, angle 3pi/2 (-Y up)
  return data
}

describe('Cartesian to linear polar warp', () => {
  it('maps known radius and direction sectors into x=radius, y=angle output and clears hidden RGB', async () => {
    const source = fixture9x9()
    const result = await warpPolarPixels(source, 9, 9, { ...DEFAULT_WARP_POLAR_CONFIG, outWidth: 9, outHeight: 4 }, noYield)
    expect(result).toMatchObject({
      width: 9,
      height: 4,
      outWidth: 9,
      outHeight: 4,
      centerX: 50,
      centerY: 50,
      centerXPixel: 4,
      centerYPixel: 4,
      maxRadius: 4,
      operations: 36,
      angleStart: '0 at +X (right)',
      angleDirection: 'clockwise toward +Y (screen down)',
      interpolation: 'nearest-neighbor',
    })
    // Row 0 (theta=0, +X): center, radius 2 red, radius 4 transparent hidden RGB -> cleared.
    expect(pixel(result, 0, 0)).toEqual([255, 255, 255, 255])
    expect(pixel(result, 4, 0)).toEqual([255, 0, 0, 255])
    expect(pixel(result, 8, 0)).toEqual([0, 0, 0, 0])
    // Row 1 (theta=pi/2, +Y down): partial alpha at radius 2, green at radius 4.
    expect(pixel(result, 4, 1)).toEqual([1, 2, 3, 77])
    expect(pixel(result, 8, 1)).toEqual([0, 255, 0, 255])
    // Row 2 (theta=pi, -X): blue at radius 4.
    expect(pixel(result, 8, 2)).toEqual([0, 0, 255, 255])
    // Row 3 (theta=3pi/2, -Y up): yellow at radius 4.
    expect(pixel(result, 8, 3)).toEqual([255, 255, 0, 255])
    // Source is never modified.
    expect(Array.from(source.subarray((4 * 9 + 8) * 4, (4 * 9 + 8) * 4 + 4))).toEqual([200, 0, 0, 0])
  })

  it('supports an explicit normalized center and fills out-of-bounds samples transparent', async () => {
    const source = fixture9x9()
    const result = await warpPolarPixels(source, 9, 9, { centerX: 100, centerY: 100, outWidth: 9, outHeight: 4 }, noYield)
    expect(result.centerXPixel).toBe(8)
    expect(result.centerYPixel).toBe(8)
    // Row 0 x=0 samples the bottom-right source pixel; radius 4 from (8,8) leaves the source.
    expect(pixel(result, 0, 0)).toEqual([10, 10, 10, 255])
    expect(pixel(result, 8, 0)).toEqual([0, 0, 0, 0])
    expect(pixel(result, 8, 1)).toEqual([0, 0, 0, 0])
    // Row 2 (theta=pi) samples left to (4,8) green; row 3 (theta=3pi/2) goes above to (8,4) hidden transparent.
    expect(pixel(result, 8, 2)).toEqual([0, 255, 0, 255])
    expect(pixel(result, 8, 3)).toEqual([0, 0, 0, 0])
  })

  it('is deterministic, yields/cancels, and enforces output and input limits', async () => {
    const source = fixture9x9()
    const config = { ...DEFAULT_WARP_POLAR_CONFIG, outWidth: 9, outHeight: 4 }
    const a = await warpPolarPixels(source, 9, 9, config, noYield)
    const b = await warpPolarPixels(source, 9, 9, config, noYield)
    expect(Array.from(a.data)).toEqual(Array.from(b.data))

    let yields = 0
    await warpPolarPixels(source, 9, 9, { ...DEFAULT_WARP_POLAR_CONFIG, outWidth: 64, outHeight: 64 }, { yieldEvery: async () => { yields += 1 } })
    expect(yields).toBeGreaterThan(0)

    let cancel = false
    await expect(
      warpPolarPixels(source, 9, 9, { ...DEFAULT_WARP_POLAR_CONFIG, outWidth: 64, outHeight: 64 }, {
        shouldCancel: () => cancel,
        yieldEvery: async () => {
          yields += 1
          cancel = true
        },
      }),
    ).rejects.toMatchObject({ code: 'POLAR-9001' })

    await expect(warpPolarPixels(new Uint8ClampedArray(4), 0, 1, config, noYield)).rejects.toMatchObject({ code: 'POLAR-1001' })
    await expect(warpPolarPixels(new Uint8ClampedArray(4), 1.5, 1, config, noYield)).rejects.toMatchObject({ code: 'POLAR-1001' })
    await expect(warpPolarPixels(new Uint8ClampedArray(3), 1, 1, config, noYield)).rejects.toMatchObject({ code: 'POLAR-1001' })
    await expect(warpPolarPixels(new Uint8ClampedArray(4), 1, 1, { outWidth: 2048, outHeight: 2048 }, noYield)).rejects.toMatchObject({ code: 'POLAR-1004' })
    expect(MAX_POLAR_OUTPUT_PIXELS).toBe(1_000_000)
  })

  it('normalizes partial configuration and warns on invalid values or oversized output', () => {
    expect(normalizeWarpPolarConfig(null)).toEqual({ config: DEFAULT_WARP_POLAR_CONFIG, warnings: [] })
    expect(normalizeWarpPolarConfig({ centerX: 0, centerY: 100, outWidth: 1, outHeight: 16 }, DEFAULT_WARP_POLAR_CONFIG)).toEqual({
      config: { centerX: 0, centerY: 100, outWidth: 1, outHeight: 16 },
      warnings: [],
    })
    expect(normalizeWarpPolarConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
    const warnings = normalizeWarpPolarConfig({
      centerX: Number.NaN,
      centerY: 101,
      outWidth: 1.5,
      outHeight: 2049,
    }).warnings
    expect(warnings.map((warning) => warning.field)).toEqual(['centerX', 'centerY', 'outWidth', 'outHeight'])
    expect(normalizeWarpPolarConfig({ outWidth: 2048, outHeight: 2048 }).warnings).toEqual([
      { field: 'size', reason: 'max-output-pixels-1000000' },
    ])
  })
})
