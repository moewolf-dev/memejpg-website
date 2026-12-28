import { describe, expect, it } from 'vitest'

import { ALPHA_MASK_SEMANTICS, applyAlphaMaskPixels } from './alpha-mask'

function rgba(pixels: number[][]): Uint8ClampedArray {
  return new Uint8ClampedArray(pixels.flat())
}
function pixel(data: Uint8ClampedArray, width: number, x: number, y: number): number[] {
  const at = (y * width + x) * 4
  return Array.from(data.subarray(at, at + 4))
}
const noYield = { yieldEvery: async () => undefined }

describe('applyAlphaMaskPixels', () => {
  it('multiplies rounded mask luma by base alpha with deterministic rounding for 0/mid/255', async () => {
    const base = rgba([
      [10, 20, 30, 255], [40, 50, 60, 255],
      [70, 80, 90, 128], [100, 110, 120, 0],
      [200, 150, 100, 51], [5, 15, 25, 200],
    ])
    const mask = rgba([
      [0, 0, 0, 255], [255, 255, 255, 255],
      [128, 128, 128, 255], [255, 255, 255, 255],
      [255, 255, 255, 255], [64, 64, 64, 255],
    ])
    const out = await applyAlphaMaskPixels(base, 2, 3, mask, 2, 3, noYield)
    expect([out.width, out.height]).toEqual([2, 3])
    // Mask 0 -> output alpha 0 with hidden RGB cleared.
    expect(pixel(out.data, 2, 0, 0)).toEqual([0, 0, 0, 0])
    // Mask 255 keeps opaque pixels unchanged.
    expect(pixel(out.data, 2, 1, 0)).toEqual([40, 50, 60, 255])
    // round(128 * 255 / 255) = 128; round(128 * 128 / 255) = 64.
    expect(pixel(out.data, 2, 0, 1)).toEqual([70, 80, 90, 64])
    // Base alpha 0 stays transparent with hidden RGB cleared even under white mask.
    expect(pixel(out.data, 2, 1, 1)).toEqual([0, 0, 0, 0])
    // White mask preserves the semi-transparent base alpha 51.
    expect(pixel(out.data, 2, 0, 2)).toEqual([200, 150, 100, 51])
    // round(64 * 255 / 255) = 64; round(200 * 64 / 255) = 50.
    expect(pixel(out.data, 2, 1, 2)).toEqual([5, 15, 25, 50])
    expect(ALPHA_MASK_SEMANTICS).toContain('Rec709')
    expect(ALPHA_MASK_SEMANTICS).toContain('outA=0 => RGB=0')
  })

  it('treats transparent mask pixels as zero (hidden RGB ignored) and scales semi-transparent masks', async () => {
    const base = rgba([[255, 0, 0, 255], [0, 255, 0, 255], [0, 0, 255, 128]])
    const mask = rgba([[255, 255, 255, 0], [255, 255, 255, 128], [128, 128, 128, 255]])
    const out = await applyAlphaMaskPixels(base, 3, 1, mask, 3, 1, noYield)
    expect(pixel(out.data, 3, 0, 0)).toEqual([0, 0, 0, 0])
    // Mask alpha 128 scales white luma: round(255 * 128 / 255) = 128.
    expect(pixel(out.data, 3, 1, 0)).toEqual([0, 255, 0, 128])
    // round(128 * 128 / 255) = 64.
    expect(pixel(out.data, 3, 2, 0)).toEqual([0, 0, 255, 64])
  })

  it('uses rounded Rec.709 luma for non-gray masks', async () => {
    const base = rgba([[10, 20, 30, 255], [10, 20, 30, 255], [10, 20, 30, 255]])
    const mask = rgba([[255, 0, 0, 255], [0, 255, 0, 255], [0, 0, 255, 255]])
    const out = await applyAlphaMaskPixels(base, 3, 1, mask, 3, 1, noYield)
    // round(0.2126*255)=54, round(0.7152*255)=182, round(0.0722*255)=18.
    expect(pixel(out.data, 3, 0, 0)).toEqual([10, 20, 30, 54])
    expect(pixel(out.data, 3, 1, 0)).toEqual([10, 20, 30, 182])
    expect(pixel(out.data, 3, 2, 0)).toEqual([10, 20, 30, 18])
  })

  it('copies exact source RGB for every non-zero base alpha in the pure core and clears alpha 0', async () => {
    const alphas = [0, 1, 50, 64, 85, 128, 200, 254, 255]
    const base = rgba(alphas.map((alpha, index) => [index * 17 + 3, 200 - index * 11, 50 + index * 23, alpha]))
    const mask = rgba(alphas.map(() => [255, 255, 255, 255]))
    const out = await applyAlphaMaskPixels(base, alphas.length, 1, mask, alphas.length, 1, noYield)
    alphas.forEach((alpha, index) => {
      const expected = alpha === 0 ? [0, 0, 0, 0] : [index * 17 + 3, 200 - index * 11, 50 + index * 23, alpha]
      expect(pixel(out.data, alphas.length, index, 0)).toEqual(expected)
    })
    expect(ALPHA_MASK_SEMANTICS).toContain('maskA=0 => mask=0')
  })

  it('rejects mismatched dimensions and invalid buffers', async () => {
    await expect(applyAlphaMaskPixels(rgba([[0, 0, 0, 255]]), 1, 1, rgba([[255, 255, 255, 255], [255, 255, 255, 255]]), 2, 1)).rejects.toMatchObject({ code: 'ALPHAMASK-1005' })
    await expect(applyAlphaMaskPixels(rgba([[0, 0, 0, 255], [0, 0, 0, 255]]), 2, 1, rgba([[255, 255, 255, 255], [255, 255, 255, 255]]), 1, 2)).rejects.toMatchObject({ code: 'ALPHAMASK-1005' })
    await expect(applyAlphaMaskPixels(new Uint8ClampedArray(3), 1, 1, new Uint8ClampedArray(4), 1, 1)).rejects.toMatchObject({ code: 'ALPHAMASK-1001' })
    await expect(applyAlphaMaskPixels(new Uint8ClampedArray(4), 1, 1, new Uint8ClampedArray(3), 1, 1)).rejects.toMatchObject({ code: 'ALPHAMASK-1001' })
    await expect(applyAlphaMaskPixels(new Uint8ClampedArray(0), 0, 1, new Uint8ClampedArray(0), 0, 1)).rejects.toMatchObject({ code: 'ALPHAMASK-1001' })
    await expect(applyAlphaMaskPixels(new Uint8ClampedArray(4), 1.5, 1, new Uint8ClampedArray(4), 1.5, 1)).rejects.toMatchObject({ code: 'ALPHAMASK-1001' })
  })

  it('checks cancellation initially, yields at row boundaries and cancels between yields', async () => {
    const width = 1
    const height = 17
    const base = new Uint8ClampedArray(width * height * 4).fill(255)
    const mask = new Uint8ClampedArray(width * height * 4).fill(255)
    await expect(applyAlphaMaskPixels(base, width, height, mask, width, height, { shouldCancel: () => true })).rejects.toMatchObject({ code: 'ALPHAMASK-9001' })

    let yields = 0
    const out = await applyAlphaMaskPixels(base, width, height, mask, width, height, {
      yieldEvery: async () => { yields += 1 },
    })
    expect(yields).toBe(1)
    expect(out.data.length).toBe(width * height * 4)

    let calls = 0
    await expect(
      applyAlphaMaskPixels(base, width, height, mask, width, height, {
        shouldCancel: () => { calls += 1; return calls > 1 },
        yieldEvery: async () => undefined,
      }),
    ).rejects.toMatchObject({ code: 'ALPHAMASK-9001' })
    expect(calls).toBe(2)
  })
})
