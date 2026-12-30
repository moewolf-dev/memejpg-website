import { describe, expect, it } from 'vitest'

import {
  CMYK_CHANNEL_KEYS,
  CMYK_INK_SCALE,
  CMYK_PNG_SCALE,
  MAX_CMYK_EDGE,
  MAX_CMYK_PIXELS,
  cmykSeparatePixels,
  normalizeCmykConfig,
  rgbToCmykInk,
} from './cmyk-separation'

const noYield = { yieldEvery: async () => undefined }

function pixels(list: number[][]): Uint8ClampedArray {
  return new Uint8ClampedArray(list.flat())
}

describe('CMYK separation preview', () => {
  it('matches colour-convert rgb.cmyk math with ink 0=no ink and 255=full ink, mapped to PNG grayscale 255-ink', () => {
    expect(CMYK_CHANNEL_KEYS).toEqual(['c', 'm', 'y', 'k'])
    expect(rgbToCmykInk(255, 255, 255)).toEqual({ c: 0, m: 0, y: 0, k: 0 })
    expect(rgbToCmykInk(0, 0, 0)).toEqual({ c: 0, m: 0, y: 0, k: 255 })
    expect(rgbToCmykInk(255, 0, 0)).toEqual({ c: 0, m: 255, y: 255, k: 0 })
    expect(rgbToCmykInk(0, 255, 0)).toEqual({ c: 255, m: 0, y: 255, k: 0 })
    expect(rgbToCmykInk(0, 0, 255)).toEqual({ c: 255, m: 255, y: 0, k: 0 })
    // 32,128,255: k=0, c=223/255, m=127/255, y=0.
    expect(rgbToCmykInk(32, 128, 255)).toEqual({ c: 223, m: 127, y: 0, k: 0 })
    // 128,64,32: k=127/255, c=0, m=0.5, y=0.75, k=0.498...
    expect(rgbToCmykInk(128, 64, 32)).toEqual({ c: 0, m: 128, y: 191, k: 127 })
  })

  it('preserves alpha, clears hidden RGB for transparent pixels, and writes four independent grayscale RGBA channels', async () => {
    const source = pixels([
      [255, 255, 255, 255],
      [255, 0, 0, 255],
      [32, 128, 255, 255],
      [128, 64, 32, 255],
      [0, 0, 0, 255],
      [200, 100, 50, 0],
      [255, 0, 0, 128],
    ])
    const result = await cmykSeparatePixels(source, 7, 1, noYield)
    expect(result).toMatchObject({
      width: 7,
      height: 1,
      totalPixels: 7,
      transparentPixels: 1,
      partialAlphaPixels: 1,
      operations: 28,
    })
    // PNG grayscale = 255 - mathematical ink amount:
    // white => four white; red => C white / M,Y black / K white;
    // black => C,M,Y white / K black; transparent alpha=0 => all RGBA 0.
    const expected = {
      c: [255, 255, 32, 255, 255, 0, 255],
      m: [255, 0, 128, 127, 255, 0, 0],
      y: [255, 0, 255, 64, 255, 0, 0],
      k: [255, 255, 255, 128, 0, 0, 255],
    }
    const alphas = [255, 255, 255, 255, 255, 0, 128]
    for (const key of CMYK_CHANNEL_KEYS) {
      const buffer = result[key]
      expect(buffer).toHaveLength(7 * 4)
      for (let index = 0; index < 7; index += 1) {
        const at = index * 4
        if (alphas[index] === 0) {
          expect(Array.from(buffer.subarray(at, at + 4))).toEqual([0, 0, 0, 0])
        } else {
          expect(Array.from(buffer.subarray(at, at + 4))).toEqual([expected[key][index], expected[key][index], expected[key][index], alphas[index]])
        }
      }
    }
    // Explicit named checks for the intuitive separation display values.
    for (const key of CMYK_CHANNEL_KEYS) {
      expect(Array.from(result[key].subarray(0, 4)), `white ${key}`).toEqual([255, 255, 255, 255])
    }
    expect(Array.from(result.c.subarray(4, 8))).toEqual([255, 255, 255, 255])
    expect(Array.from(result.m.subarray(4, 8))).toEqual([0, 0, 0, 255])
    expect(Array.from(result.y.subarray(4, 8))).toEqual([0, 0, 0, 255])
    expect(Array.from(result.k.subarray(4, 8))).toEqual([255, 255, 255, 255])
    expect(Array.from(result.c.subarray(16, 20))).toEqual([255, 255, 255, 255])
    expect(Array.from(result.m.subarray(16, 20))).toEqual([255, 255, 255, 255])
    expect(Array.from(result.y.subarray(16, 20))).toEqual([255, 255, 255, 255])
    expect(Array.from(result.k.subarray(16, 20))).toEqual([0, 0, 0, 255])
    // Each channel is a true grayscale image, not an RGB split.
    expect(Array.from(result.c.subarray(8, 12))).toEqual([32, 32, 32, 255])
    expect(Array.from(result.m.subarray(8, 12))).toEqual([128, 128, 128, 255])
    expect(Array.from(result.y.subarray(8, 12))).toEqual([255, 255, 255, 255])
    expect(result.inkScale).toBe(CMYK_INK_SCALE)
    expect(result.pngScale).toBe(CMYK_PNG_SCALE)
    expect(result.inkScale).toContain('0=no ink')
    expect(result.pngScale).toContain('255 - ink')
  })

  it('is deterministic, yields/cancels, and enforces dimensions, pixel and operation limits', async () => {
    const source = pixels([[12, 34, 56, 255]])
    const a = await cmykSeparatePixels(source, 1, 1, noYield)
    const b = await cmykSeparatePixels(source, 1, 1, noYield)
    expect(Array.from(a.c)).toEqual(Array.from(b.c))

    let yields = 0
    const tall = new Uint8ClampedArray(4 * 33 * 4)
    await cmykSeparatePixels(tall, 4, 33, { yieldEvery: async () => { yields += 1 } })
    expect(yields).toBeGreaterThan(0)

    let cancel = false
    await expect(
      cmykSeparatePixels(tall, 4, 33, {
        shouldCancel: () => cancel,
        yieldEvery: async () => {
          cancel = true
        },
      }),
    ).rejects.toMatchObject({ code: 'CMYK-9001' })

    await expect(cmykSeparatePixels(new Uint8ClampedArray(4), 0, 1, noYield)).rejects.toMatchObject({ code: 'CMYK-1001' })
    await expect(cmykSeparatePixels(new Uint8ClampedArray(4), 1.5, 1, noYield)).rejects.toMatchObject({ code: 'CMYK-1001' })
    await expect(cmykSeparatePixels(new Uint8ClampedArray(3), 1, 1, noYield)).rejects.toMatchObject({ code: 'CMYK-1001' })
    await expect(cmykSeparatePixels(new Uint8ClampedArray(4), 4097, 1, noYield)).rejects.toMatchObject({ code: 'CMYK-1004' })
    await expect(cmykSeparatePixels(new Uint8ClampedArray(4), 2000, 2001, noYield)).rejects.toMatchObject({ code: 'CMYK-1004' })
    expect(MAX_CMYK_PIXELS).toBe(4_000_000)
    expect(MAX_CMYK_EDGE).toBe(4096)
    expect(normalizeCmykConfig({})).toEqual({ config: {}, warnings: [] })
    expect(normalizeCmykConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
  })
})
