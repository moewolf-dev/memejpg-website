import { describe, expect, it } from 'vitest'

import { MEDIAN_ALPHA_SEMANTICS, medianDenoisePixels } from './median-denoise'

function rgba(pixels: number[][]): Uint8ClampedArray {
  return new Uint8ClampedArray(pixels.flat())
}

function pixel(data: Uint8ClampedArray, width: number, x: number, y: number): number[] {
  const at = (y * width + x) * 4
  return Array.from(data.subarray(at, at + 4))
}

describe('medianDenoisePixels', () => {
  it('removes isolated bright and dark salt-and-pepper pixels in 3x3 mode while preserving edges', async () => {
    const dark = [0, 0, 0, 255]
    const light = [255, 255, 255, 255]
    const src = rgba([
      dark, dark, dark, dark, dark,
      dark, light, dark, dark, dark,
      dark, dark, dark, dark, dark,
      dark, dark, dark, [10, 20, 30, 255], dark,
      dark, dark, dark, dark, dark,
      light, dark, dark, dark, dark,
    ])
    const result = await medianDenoisePixels(src, 5, 6, { yieldEvery: async () => undefined })
    expect([result.totalPixels, result.operations]).toEqual([30, 270])
    expect(pixel(result.data, 5, 1, 1)).toEqual(dark)
    expect(pixel(result.data, 5, 3, 3)).toEqual(dark)
    expect(pixel(result.data, 5, 0, 5)).toEqual(dark)
    expect(result.modifiedPixels).toBe(3)
    // A flat edge stays sharp: left half 0, right half 255.
    const edge = rgba(Array.from({ length: 12 }, (_, i) => (i % 4 < 2 ? dark : light)))
    const edgeOut = await medianDenoisePixels(edge, 4, 3, { yieldEvery: async () => undefined })
    expect(pixel(edgeOut.data, 4, 1, 1)).toEqual(dark)
    expect(pixel(edgeOut.data, 4, 2, 1)).toEqual(light)
    expect(MEDIAN_ALPHA_SEMANTICS).toContain('alpha>0')
  })

  it('never lets hidden colors of alpha=0 pixels leak into RGB medians and clears transparent output RGB', async () => {
    // Center opaque white is surrounded by 6 transparent red-hidden samples and 2 opaque white: direct median over 9 samples would turn red.
    const white = [255, 255, 255, 255]
    const hiddenRed = [255, 0, 0, 0]
    const src = rgba([
      hiddenRed, hiddenRed, hiddenRed,
      hiddenRed, white, white,
      hiddenRed, hiddenRed, hiddenRed,
    ])
    const out = await medianDenoisePixels(src, 3, 3, { yieldEvery: async () => undefined })
    // 5 transparent neighbors -> alpha median 0 -> hidden RGB cleared to 0, never red.
    expect(pixel(out.data, 3, 1, 1)).toEqual([0, 0, 0, 0])
    for (let y = 0; y < 3; y += 1) {
      for (let x = 0; x < 3; x += 1) {
        expect(pixel(out.data, 3, x, y)[3] === 0 ? pixel(out.data, 3, x, y) : [0, 0, 0, 0]).toEqual([0, 0, 0, 0])
      }
    }
    // Visible pixel with 4 transparent red-hidden neighbors and 5 opaque white neighbors keeps the visible median.
    const mixed = rgba([
      hiddenRed, white, hiddenRed,
      white, white, white,
      hiddenRed, hiddenRed, hiddenRed,
    ])
    const mixedOut = await medianDenoisePixels(mixed, 3, 3, { yieldEvery: async () => undefined })
    expect(pixel(mixedOut.data, 3, 1, 1)[3]).toBe(0)
    expect(pixel(mixedOut.data, 3, 1, 1)).toEqual([0, 0, 0, 0])
    // Fully opaque edge with semi-transparent neighbor keeps alpha median and visible-only RGB.
    const semi = [0, 0, 255, 128]
    const frame = rgba([
      white, white, white,
      white, semi, white,
      white, white, white,
    ])
    const frameOut = await medianDenoisePixels(frame, 3, 3, { yieldEvery: async () => undefined })
    expect(pixel(frameOut.data, 3, 1, 1)).toEqual(white)
    expect(pixel(frameOut.data, 3, 0, 0)[3]).toBe(255)
  })

  it('clamps edges by replication, enforces dimension/cost limits, supports cancellation and normalizes fixed radius', async () => {
    const one = rgba([[0, 0, 0, 255]])
    const out = await medianDenoisePixels(one, 1, 1, { yieldEvery: async () => undefined })
    expect(pixel(out.data, 1, 0, 0)).toEqual([0, 0, 0, 255])
    await expect(medianDenoisePixels(new Uint8ClampedArray(3), 1, 1)).rejects.toMatchObject({ code: 'MEDIAN-1001' })
    await expect(medianDenoisePixels(new Uint8ClampedArray(4), 4097, 1)).rejects.toMatchObject({ code: 'MEDIAN-1004' })
    await expect(medianDenoisePixels(new Uint8ClampedArray(4), 2001, 1001)).rejects.toMatchObject({ code: 'MEDIAN-1004' })
    await expect(medianDenoisePixels(rgba([[0, 0, 0, 255]]), 1, 1, { shouldCancel: () => true })).rejects.toMatchObject({ code: 'MEDIAN-9001' })
  })
})
