import { describe, expect, it } from 'vitest'

import { compositeMaskPixels, MASK_COMPOSITE_SEMANTICS } from './mask-composite'

function pixel(r: number, g: number, b: number, a: number): Uint8ClampedArray {
  return new Uint8ClampedArray([r, g, b, a])
}

describe('mask-composite core', () => {
  it('scales foreground alpha by grayscale mask and composites over background with straight-alpha source-over', async () => {
    const fg = pixel(0, 255, 0, 255)
    const bg = pixel(255, 0, 0, 255)
    const mask = pixel(128, 128, 128, 255)
    const result = await compositeMaskPixels(fg, 1, 1, bg, 1, 1, mask, 1, 1, { yieldEvery: async () => {} })
    expect(Array.from(result.data)).toEqual([127, 128, 0, 255])
    expect(result.visibleMaskPixels).toBe(1)
    expect(result.maskedForegroundPixels).toBe(1)
    expect(result.transparentOutputPixels).toBe(0)
    expect(result.semantics).toBe(MASK_COMPOSITE_SEMANTICS)
  })

  it('keeps background for black mask, foreground for white mask, and separates mask alpha from grayscale', async () => {
    const fg = pixel(0, 0, 255, 255)
    const bg = pixel(200, 100, 50, 255)
    const black = await compositeMaskPixels(fg, 1, 1, bg, 1, 1, pixel(0, 0, 0, 255), 1, 1, { yieldEvery: async () => {} })
    expect(Array.from(black.data)).toEqual([200, 100, 50, 255])
    const white = await compositeMaskPixels(fg, 1, 1, bg, 1, 1, pixel(255, 255, 255, 255), 1, 1, { yieldEvery: async () => {} })
    expect(Array.from(white.data)).toEqual([0, 0, 255, 255])
    // mask alpha=0 ignores hidden white RGB -> maskValue 0 -> background.
    const hidden = await compositeMaskPixels(fg, 1, 1, bg, 1, 1, pixel(255, 255, 255, 0), 1, 1, { yieldEvery: async () => {} })
    expect(Array.from(hidden.data)).toEqual([200, 100, 50, 255])
    // Colored mask uses rounded Rec.709 luma * alpha / 255.
    const red = await compositeMaskPixels(fg, 1, 1, pixel(0, 0, 0, 255), 1, 1, pixel(255, 0, 0, 255), 1, 1, { yieldEvery: async () => {} })
    // luma 54, fs = round(255*54/255) = 54; over opaque black -> [0,0,54,255]
    expect(Array.from(red.data)).toEqual([0, 0, 54, 255])
  })

  it('preserves real output alpha over transparent background and ignores all hidden RGB', async () => {
    const fg = pixel(10, 20, 30, 153)
    const bg = pixel(250, 240, 230, 0)
    const mask = pixel(255, 255, 255, 255)
    const result = await compositeMaskPixels(fg, 1, 1, bg, 1, 1, mask, 1, 1, { yieldEvery: async () => {} })
    expect(Array.from(result.data)).toEqual([10, 20, 30, 153])
    const empty = await compositeMaskPixels(pixel(250, 0, 250, 0), 1, 1, pixel(250, 250, 0, 0), 1, 1, pixel(255, 255, 255, 255), 1, 1, { yieldEvery: async () => {} })
    expect(Array.from(empty.data)).toEqual([0, 0, 0, 0])
    expect(empty.transparentOutputPixels).toBe(1)
  })

  it('composites semi-transparent foreground over semi-transparent background with straight-alpha source-over', async () => {
    // fs=153, ba=102; den=153*255+102*102=39015+10404=49419; outA=round(49419/255)=194
    const result = await compositeMaskPixels(pixel(255, 0, 0, 153), 1, 1, pixel(0, 0, 255, 102), 1, 1, pixel(255, 255, 255, 255), 1, 1, { yieldEvery: async () => {} })
    const den = 153 * 255 + 102 * 102
    expect(Array.from(result.data)).toEqual([
      Math.round((255 * 153 * 255) / den),
      0,
      Math.round((255 * 102 * 102) / den),
      Math.round(den / 255),
    ])
  })

  it('rejects mismatched sizes, invalid dimensions, limits and cancellation', async () => {
    await expect(compositeMaskPixels(new Uint8ClampedArray(4), 1, 1, new Uint8ClampedArray(4), 1, 1, new Uint8ClampedArray(16), 2, 2)).rejects.toMatchObject({ code: 'MASKCOMP-1005' })
    await expect(compositeMaskPixels(new Uint8ClampedArray(0), 0, 1, new Uint8ClampedArray(0), 0, 1, new Uint8ClampedArray(0), 0, 1)).rejects.toMatchObject({ code: 'MASKCOMP-1001' })
    await expect(compositeMaskPixels(new Uint8ClampedArray(4), 1, 1, new Uint8ClampedArray(4), 1, 1, new Uint8ClampedArray(4), 1, 1, { shouldCancel: () => true })).rejects.toMatchObject({ code: 'MASKCOMP-9001' })
    await expect(compositeMaskPixels(new Uint8ClampedArray(4), 1, 1, new Uint8ClampedArray(4), 1, 1, new Uint8ClampedArray(4), 1, 1, { shouldCancel: () => true, yieldEvery: async () => {} })).rejects.toMatchObject({ code: 'MASKCOMP-9001' })
  })

  it('yields by rows and handles multi-pixel buffers deterministically', async () => {
    const width = 3
    const height = 20
    const total = width * height * 4
    const fg = new Uint8ClampedArray(total).fill(255)
    const bg = new Uint8ClampedArray(total)
    const mask = new Uint8ClampedArray(total).fill(255)
    let yields = 0
    const result = await compositeMaskPixels(fg, width, height, bg, width, height, mask, width, height, {
      yieldEvery: async () => { yields += 1 },
    })
    expect(result.data.length).toBe(total)
    expect(result.totalPixels).toBe(width * height)
    expect(yields).toBeGreaterThan(1)
    expect(Array.from(result.data.subarray(0, 4))).toEqual([255, 255, 255, 255])
  })
})
