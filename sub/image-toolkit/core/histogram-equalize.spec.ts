import { describe, expect, it } from 'vitest'

import { HISTOGRAM_EQUALIZE_SEMANTICS, equalizeHistogramPixels } from './histogram-equalize'

function rgba(pixels: number[][]): Uint8ClampedArray {
  return new Uint8ClampedArray(pixels.flat())
}
function pixel(data: Uint8ClampedArray, width: number, x: number, y: number): number[] {
  const at = (y * width + x) * 4
  return Array.from(data.subarray(at, at + 4))
}
const noYield = { yieldEvery: async () => undefined }

describe('equalizeHistogramPixels', () => {
  it('remaps non-uniform luma via CDF LUT, converts to gray, preserves alpha and excludes/clears transparent pixels', async () => {
    const width = 4
    const height = 2
    const input = rgba([
      [10, 10, 10, 255], [40, 40, 40, 255], [0, 255, 0, 255], [255, 255, 255, 51],
      [90, 90, 90, 255], [200, 200, 200, 255], [200, 0, 0, 0], [0, 200, 0, 0],
    ])
    // Non-transparent lumas: 10,40,90,182(green),200,255. N=6, low=10(hist=1),
    // scale=255/(6-1)=51; LUT: 10->0, 40->51, 90->102, 182->153, 200->204, 255->255.
    // Transparent pixels with luma 54/182 are excluded from the histogram.
    const out = await equalizeHistogramPixels(input, width, height, noYield)
    expect({ width: out.width, height: out.height }).toEqual({ width: 4, height: 2 })
    expect(pixel(out.data, width, 0, 0)).toEqual([0, 0, 0, 255])
    expect(pixel(out.data, width, 1, 0)).toEqual([51, 51, 51, 255])
    expect(pixel(out.data, width, 2, 0)).toEqual([153, 153, 153, 255])
    expect(pixel(out.data, width, 3, 0)).toEqual([255, 255, 255, 51])
    expect(pixel(out.data, width, 0, 1)).toEqual([102, 102, 102, 255])
    expect(pixel(out.data, width, 1, 1)).toEqual([204, 204, 204, 255])
    expect(pixel(out.data, width, 2, 1)).toEqual([0, 0, 0, 0])
    expect(pixel(out.data, width, 3, 1)).toEqual([0, 0, 0, 0])
    expect(HISTOGRAM_EQUALIZE_SEMANTICS).toContain('low bin->0')
  })

  it('uses fixed Math.round half-up rounding and lowest-bin anchoring', async () => {
    const lumas = [10, 20, 30, 40, 50, 60, 70]
    const input = rgba(lumas.map((value) => [value, value, value, 255]))
    const out = await equalizeHistogramPixels(input, lumas.length, 1, noYield)
    // N=7, low=10(hist=1), scale=255/6=42.5:
    // 20->round(42.5)=43, 30->85, 40->round(127.5)=128, 50->170, 60->round(212.5)=213, 70->255.
    const values = lumas.map((_, index) => pixel(out.data, lumas.length, index, 0))
    expect(values).toEqual([
      [0, 0, 0, 255],
      [43, 43, 43, 255],
      [85, 85, 85, 255],
      [128, 128, 128, 255],
      [170, 170, 170, 255],
      [213, 213, 213, 255],
      [255, 255, 255, 255],
    ])
  })

  it('keeps a single luminance unchanged (gray) without division, and preserves alpha', async () => {
    // Pure red has rounded Rec.709 luma 54, matching gray 54.
    const input = rgba([
      [54, 54, 54, 255], [255, 0, 0, 255], [54, 54, 54, 51], [255, 0, 0, 0],
    ])
    const out = await equalizeHistogramPixels(input, 4, 1, noYield)
    expect(pixel(out.data, 4, 0, 0)).toEqual([54, 54, 54, 255])
    expect(pixel(out.data, 4, 1, 0)).toEqual([54, 54, 54, 255])
    expect(pixel(out.data, 4, 2, 0)).toEqual([54, 54, 54, 51])
    expect(pixel(out.data, 4, 3, 0)).toEqual([0, 0, 0, 0])
  })

  it('handles an all-transparent image without division or hidden RGB leakage', async () => {
    const input = rgba([
      [255, 0, 0, 0], [0, 255, 0, 0],
      [0, 0, 255, 0], [20, 30, 40, 0],
    ])
    const out = await equalizeHistogramPixels(input, 2, 2, noYield)
    for (let index = 0; index < 4; index += 1) {
      expect(pixel(out.data, 2, index % 2, Math.floor(index / 2))).toEqual([0, 0, 0, 0])
    }
  })

  it('validates dimensions/limits/pixels, yields at row boundaries and supports cancellation', async () => {
    await expect(equalizeHistogramPixels(new Uint8ClampedArray(4), 0, 1, noYield)).rejects.toMatchObject({ code: 'HISTEQ-1001' })
    await expect(equalizeHistogramPixels(new Uint8ClampedArray(4), 1.5, 1, noYield)).rejects.toMatchObject({ code: 'HISTEQ-1001' })
    await expect(equalizeHistogramPixels(new Uint8ClampedArray(3), 1, 1, noYield)).rejects.toMatchObject({ code: 'HISTEQ-1001' })
    await expect(equalizeHistogramPixels(new Uint8ClampedArray(4), 8193, 1, noYield)).rejects.toMatchObject({ code: 'HISTEQ-1004' })
    await expect(equalizeHistogramPixels(new Uint8ClampedArray(4), 1, 8193, noYield)).rejects.toMatchObject({ code: 'HISTEQ-1004' })
    await expect(equalizeHistogramPixels(new Uint8ClampedArray(4), 8192, 2049, noYield)).rejects.toMatchObject({ code: 'HISTEQ-1004' })

    const height = 36
    const input = new Uint8ClampedArray(height * 4).fill(255)
    await expect(equalizeHistogramPixels(input, 1, height, { shouldCancel: () => true })).rejects.toMatchObject({ code: 'HISTEQ-9001' })
    let yields = 0
    const ok = await equalizeHistogramPixels(input, 1, height, { yieldEvery: async () => { yields += 1 } })
    // Two passes, each yielding at rows 16 and 32.
    expect(yields).toBe(4)
    expect(ok.data.length).toBe(input.length)

    let calls = 0
    let yieldsBeforeCancel = 0
    await expect(
      equalizeHistogramPixels(input, 1, height, {
        shouldCancel: () => { calls += 1; return yieldsBeforeCancel > 0 },
        yieldEvery: async () => { yieldsBeforeCancel += 1 },
      }),
    ).rejects.toMatchObject({ code: 'HISTEQ-9001' })
    expect(calls).toBeGreaterThanOrEqual(2)
  })
})
