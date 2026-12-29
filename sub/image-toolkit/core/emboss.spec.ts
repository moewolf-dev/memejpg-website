import { describe, expect, it } from 'vitest'

import { EMBOSS_SEMANTICS, embossPixels } from './emboss'

function rgba(pixels: number[][]): Uint8ClampedArray {
  return new Uint8ClampedArray(pixels.flat())
}
function pixel(data: Uint8ClampedArray, width: number, x: number, y: number): number[] {
  const at = (y * width + x) * 4
  return Array.from(data.subarray(at, at + 4))
}
function gray(value: number, alpha = 255): number[] {
  return [value, value, value, alpha]
}
const noYield = { yieldEvery: async () => undefined }

describe('embossPixels', () => {
  it('maps a uniform colour block to neutral gray 128 while preserving alpha', async () => {
    const uniform = Array.from({ length: 8 }, () => [80, 120, 160, 255])
    const out = await embossPixels(rgba(uniform), 4, 2, noYield)
    expect([out.width, out.height]).toEqual([4, 2])
    for (let y = 0; y < 2; y += 1) {
      for (let x = 0; x < 4; x += 1) expect(pixel(out.data, 4, x, y)).toEqual([128, 128, 128, 255])
    }
    const one = await embossPixels(rgba([[10, 20, 30, 77]]), 1, 1, noYield)
    expect(pixel(one.data, 1, 0, 0)).toEqual([128, 128, 128, 77])
    expect(EMBOSS_SEMANTICS).toContain('+128 clamp')
  })

  it('applies the fixed 3x3 kernel direction with paired bright/dark edges and Rec.709 grayscale', async () => {
    // 5x3 vertical line luma 110 on background luma 100:
    // left neighbor 158 (bright), right neighbor 98 (dark), flat/line 128.
    const soft = []
    for (let y = 0; y < 3; y += 1) for (let x = 0; x < 5; x += 1) soft.push(gray(x === 2 ? 110 : 100))
    const out = await embossPixels(rgba(soft), 5, 3, noYield)
    for (let y = 0; y < 3; y += 1) {
      expect(pixel(out.data, 5, 0, y)).toEqual([128, 128, 128, 255])
      expect(pixel(out.data, 5, 1, y)).toEqual([158, 158, 158, 255])
      expect(pixel(out.data, 5, 2, y)).toEqual([128, 128, 128, 255])
      expect(pixel(out.data, 5, 3, y)).toEqual([98, 98, 98, 255])
      expect(pixel(out.data, 5, 4, y)).toEqual([128, 128, 128, 255])
    }

    // Pure blue line has rounded Rec.709 luma 18 vs gray 50 background: paired 32/224.
    const color = []
    for (let y = 0; y < 3; y += 1) for (let x = 0; x < 5; x += 1) color.push(x === 2 ? [0, 0, 255, 255] : gray(50))
    const colorOut = await embossPixels(rgba(color), 5, 3, noYield)
    for (let y = 0; y < 3; y += 1) {
      expect(pixel(colorOut.data, 5, 1, y)).toEqual([32, 32, 32, 255])
      expect(pixel(colorOut.data, 5, 2, y)).toEqual([128, 128, 128, 255])
      expect(pixel(colorOut.data, 5, 3, y)).toEqual([224, 224, 224, 255])
    }
  })

  it('preserves semi-transparent alpha, includes visible semi neighbors and ignores transparent hidden RGB', async () => {
    const semi = [
      gray(50), gray(50), gray(50),
      gray(50), gray(200, 128), gray(50),
      gray(50), gray(50), gray(50),
    ]
    const out = await embossPixels(rgba(semi), 3, 3, noYield)
    expect(pixel(out.data, 3, 1, 1)).toEqual([128, 128, 128, 128])
    expect(pixel(out.data, 3, 0, 0)).toEqual([255, 255, 255, 255])
    expect(pixel(out.data, 3, 2, 2)).toEqual([0, 0, 0, 255])
    expect(pixel(out.data, 3, 0, 1)).toEqual([255, 255, 255, 255])
    expect(pixel(out.data, 3, 1, 2)).toEqual([0, 0, 0, 255])

    // Same layout with a transparent neighbor carrying different hidden RGB: visible output identical.
    const withHidden = (hidden: number[]) => [
      gray(100), gray(100), gray(100),
      gray(100), gray(100), hidden,
      gray(100), gray(100), gray(100),
    ]
    const redHidden = await embossPixels(rgba(withHidden([255, 0, 0, 0])), 3, 3, noYield)
    const blueHidden = await embossPixels(rgba(withHidden([0, 0, 255, 0])), 3, 3, noYield)
    expect(Array.from(redHidden.data)).toEqual(Array.from(blueHidden.data))
    for (let y = 0; y < 3; y += 1) {
      for (let x = 0; x < 3; x += 1) {
        if (x === 2 && y === 1) expect(pixel(redHidden.data, 3, x, y)).toEqual([0, 0, 0, 0])
        else expect(pixel(redHidden.data, 3, x, y)).toEqual([128, 128, 128, 255])
      }
    }
  })

  it('validates dimensions/limits/pixels, yields at row boundaries and supports cancellation', async () => {
    await expect(embossPixels(new Uint8ClampedArray(4), 0, 1, noYield)).rejects.toMatchObject({ code: 'EMBOSS-1001' })
    await expect(embossPixels(new Uint8ClampedArray(4), 1.5, 1, noYield)).rejects.toMatchObject({ code: 'EMBOSS-1001' })
    await expect(embossPixels(new Uint8ClampedArray(3), 1, 1, noYield)).rejects.toMatchObject({ code: 'EMBOSS-1001' })
    await expect(embossPixels(new Uint8ClampedArray(4), 8193, 1, noYield)).rejects.toMatchObject({ code: 'EMBOSS-1004' })
    await expect(embossPixels(new Uint8ClampedArray(4), 1, 8193, noYield)).rejects.toMatchObject({ code: 'EMBOSS-1004' })
    await expect(embossPixels(new Uint8ClampedArray(4), 2000, 2001, noYield)).rejects.toMatchObject({ code: 'EMBOSS-1004' })

    const height = 36
    const input = new Uint8ClampedArray(height * 4).fill(255)
    await expect(embossPixels(input, 1, height, { shouldCancel: () => true })).rejects.toMatchObject({ code: 'EMBOSS-9001' })
    let yields = 0
    const ok = await embossPixels(input, 1, height, { yieldEvery: async () => { yields += 1 } })
    // Two passes, each yielding at rows 16 and 32.
    expect(yields).toBe(4)
    expect(ok.data.length).toBe(input.length)

    let yieldsBeforeCancel = 0
    let calls = 0
    await expect(
      embossPixels(input, 1, height, {
        shouldCancel: () => { calls += 1; return yieldsBeforeCancel > 0 },
        yieldEvery: async () => { yieldsBeforeCancel += 1 },
      }),
    ).rejects.toMatchObject({ code: 'EMBOSS-9001' })
    expect(calls).toBeGreaterThanOrEqual(2)
  })
})
