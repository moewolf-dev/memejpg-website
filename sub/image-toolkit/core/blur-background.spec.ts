import { describe, expect, it } from 'vitest'

import {
  BLUR_BACKGROUND_SEMANTICS,
  blurBackgroundPixels,
  DEFAULT_BLUR_BACKGROUND_CONFIG,
  normalizeBlurBackgroundConfig,
  parseBlurBackgroundConfig,
} from './blur-background'

function expectCode(run: () => unknown, code: string): void {
  try {
    run()
  } catch (error) {
    expect((error as { code?: string }).code).toBe(code)
    return
  }
  throw new Error(`expected ToolkitError ${code}`)
}

function rgba(pixels: number[][]): Uint8ClampedArray {
  const out = new Uint8ClampedArray(pixels.length * 4)
  pixels.forEach((pixel, index) => out.set(pixel, index * 4))
  return out
}
function pixel(result: { data: Uint8ClampedArray; width: number }, x: number, y: number): number[] {
  const at = (y * result.width + x) * 4
  return Array.from(result.data.subarray(at, at + 4))
}
function kernel(radius: number): number[] {
  const sigma = Math.max(0.5, radius / 2)
  const raw: number[] = []
  let sum = 0
  for (let k = -radius; k <= radius; k += 1) {
    const value = Math.exp(-(k * k) / (2 * sigma * sigma))
    raw.push(value)
    sum += value
  }
  return raw.map((value) => value / sum)
}

describe('blur-background core', () => {
  it('keeps a complete sharp contain-centered foreground over a cover-cropped background and reports geometry', () => {
    const source = rgba([
      [255, 0, 0, 255], [0, 255, 0, 255], [0, 0, 255, 255], [255, 255, 255, 255],
      [255, 0, 0, 255], [0, 255, 0, 255], [0, 0, 255, 255], [255, 255, 255, 255],
    ])
    const result = blurBackgroundPixels(source, 4, 2, { width: 4, height: 8, blurRadius: 0, background: '#000000' })
    expect(result).toMatchObject({
      width: 4, height: 8, sourceWidth: 4, sourceHeight: 2,
      blurRadius: 0, background: '#000000',
      foreground: { x: 0, y: 3, width: 4, height: 2 },
      totalPixels: 32, operations: 32 * 18 + 8 * 2,
      semantics: BLUR_BACKGROUND_SEMANTICS,
    })
    // Foreground rows keep the full source without cropping or blur.
    expect(pixel(result, 0, 3)).toEqual([255, 0, 0, 255])
    expect(pixel(result, 1, 3)).toEqual([0, 255, 0, 255])
    expect(pixel(result, 2, 3)).toEqual([0, 0, 255, 255])
    expect(pixel(result, 3, 3)).toEqual([255, 255, 255, 255])
    expect(pixel(result, 0, 4)).toEqual([255, 0, 0, 255])
    expect(pixel(result, 3, 4)).toEqual([255, 255, 255, 255])
    // Background outside the foreground is cover-scaled and center-cropped (green/blue gradient, no red/white).
    const bgLeft = pixel(result, 0, 0)
    const bgRight = pixel(result, 3, 0)
    expect(bgLeft).toEqual([0, 223, 32, 255])
    expect(bgRight).toEqual([0, 32, 223, 255])
    expect(pixel(result, 0, 7)).toEqual(bgLeft)
    for (let y = 0; y < 8; y += 1) {
      for (let x = 0; x < 4; x += 1) expect(pixel(result, x, y)[3]).toBe(255)
    }
  })

  it('flattens transparent source over the explicit background color without reading hidden RGB', () => {
    const source = rgba([
      [255, 0, 0, 0], [200, 100, 50, 128],
      [0, 0, 0, 255], [12, 34, 56, 255],
    ])
    const result = blurBackgroundPixels(source, 2, 2, { width: 2, height: 2, blurRadius: 0, background: '#112233' })
    expect(result.foreground).toEqual({ x: 0, y: 0, width: 2, height: 2 })
    // alpha=0 hidden red is ignored and becomes the explicit #112233 background.
    expect(pixel(result, 0, 0)).toEqual([17, 34, 51, 255])
    // opaque pixels remain exact.
    expect(pixel(result, 0, 1)).toEqual([0, 0, 0, 255])
    expect(pixel(result, 1, 1)).toEqual([12, 34, 56, 255])
    // semi-transparent foreground blends over the already flattened background sample.
    const bg = [17, 34, 51]
    const src = [200, 100, 50]
    const alpha = 128
    const flat = src.map((channel, i) => Math.round((channel * alpha + bg[i] * (255 - alpha)) / 255))
    const expectedPartial = src.map((channel, i) => Math.round((channel * alpha) / 255 + flat[i] * (1 - alpha / 255)))
    const actualPartial = pixel(result, 1, 0)
    expect(actualPartial[3]).toBe(255)
    actualPartial.slice(0, 3).forEach((value, i) => expect(value).toBe(expectedPartial[i]))
  })

  it('blurs the flattened cover background with a separable Gaussian while foreground transparency reveals it', () => {
    const source = rgba([
      [255, 255, 255, 255], [255, 255, 255, 255], [255, 255, 255, 255], [255, 255, 255, 255],
      [255, 0, 0, 0], [0, 255, 0, 0], [0, 0, 255, 0], [255, 255, 0, 0],
    ])
    const flat = blurBackgroundPixels(source, 4, 2, { width: 4, height: 4, blurRadius: 0, background: '#000000' })
    expect(flat.foreground).toEqual({ x: 0, y: 1, width: 4, height: 2 })
    // radius 0: top row background white, fg row1 white, row2 transparent over black bg, bottom row black.
    expect(pixel(flat, 0, 0)).toEqual([255, 255, 255, 255])
    expect(pixel(flat, 0, 1)).toEqual([255, 255, 255, 255])
    expect(pixel(flat, 0, 2)).toEqual([64, 64, 64, 255])
    expect(pixel(flat, 0, 3)).toEqual([0, 0, 0, 255])

    const radius = 2
    const blurred = blurBackgroundPixels(source, 4, 2, { width: 4, height: 4, blurRadius: radius, background: '#000000' })
    const weights = kernel(radius)
    const backgroundValues = [255, 191, 64, 0]
    const expectedAtY = (y: number) => {
      let value = 0
      for (let k = -radius; k <= radius; k += 1) {
        const sy = Math.max(0, Math.min(3, y + k))
        value += weights[k + radius] * backgroundValues[sy]
      }
      return Math.round(value)
    }
    // y=0 background only; y=1 foreground white; y=2 transparent foreground reveals blurred background.
    expect(pixel(blurred, 0, 0)).toEqual([expectedAtY(0), expectedAtY(0), expectedAtY(0), 255])
    expect(pixel(blurred, 0, 1)).toEqual([255, 255, 255, 255])
    expect(pixel(blurred, 0, 2)).toEqual([expectedAtY(2), expectedAtY(2), expectedAtY(2), 255])
    expect(pixel(blurred, 0, 3)).toEqual([expectedAtY(3), expectedAtY(3), expectedAtY(3), 255])
    expect(pixel(blurred, 0, 0)[0]).toBeGreaterThan(pixel(blurred, 0, 2)[0])
    expect(pixel(blurred, 0, 2)[0]).toBeGreaterThan(pixel(blurred, 0, 3)[0])
    // Hidden red/green/blue in transparent bottom row never leaks: all channels stay equal gray.
    for (let y = 0; y < 4; y += 1) {
      for (let x = 0; x < 4; x += 1) {
        const p = pixel(blurred, x, y)
        expect(p[0]).toBe(p[1])
        expect(p[1]).toBe(p[2])
        expect(p[3]).toBe(255)
      }
    }
  })

  it('validates and normalizes config, enforces limits and supports cancellation', () => {
    expect(DEFAULT_BLUR_BACKGROUND_CONFIG).toEqual({ width: 1080, height: 1080, blurRadius: 16, background: '#ffffff' })
    expect(normalizeBlurBackgroundConfig(null)).toEqual({ config: DEFAULT_BLUR_BACKGROUND_CONFIG, warnings: [] })
    expect(normalizeBlurBackgroundConfig({ width: 0, height: 5000, blurRadius: 65, background: 'white' })).toEqual({
      config: DEFAULT_BLUR_BACKGROUND_CONFIG,
      warnings: [
        { field: 'width', reason: 'expected-integer-1-4096' },
        { field: 'height', reason: 'expected-integer-1-4096' },
        { field: 'blurRadius', reason: 'expected-integer-0-64' },
        { field: 'background', reason: 'expected-hex-rrggbb' },
      ],
    })
    expect(normalizeBlurBackgroundConfig({ width: '640', height: '480', blurRadius: '4', background: '#AABBCC' })).toEqual({
      config: { width: 640, height: 480, blurRadius: 4, background: '#aabbcc' }, warnings: [],
    })
    expect(normalizeBlurBackgroundConfig('bad')).toEqual({
      config: DEFAULT_BLUR_BACKGROUND_CONFIG,
      warnings: [{ field: 'config', reason: 'expected-object' }],
    })
    expect(parseBlurBackgroundConfig(undefined)).toEqual(DEFAULT_BLUR_BACKGROUND_CONFIG)
    expectCode(() => parseBlurBackgroundConfig('bad'), 'BLURBG-1001')
    expectCode(() => parseBlurBackgroundConfig({ width: 1.5 }), 'BLURBG-1001')
    expectCode(() => parseBlurBackgroundConfig({ blurRadius: -1 }), 'BLURBG-1001')
    expectCode(() => parseBlurBackgroundConfig({ background: '#fff' }), 'BLURBG-1001')

    const small = rgba([[1, 2, 3, 255]])
    expectCode(() => blurBackgroundPixels(small, 0, 1, {}), 'BLURBG-1001')
    expectCode(() => blurBackgroundPixels(small, 2, 1, {}), 'BLURBG-1001')
    expectCode(() => blurBackgroundPixels(small, 4097, 1, {}), 'BLURBG-1004')
    expectCode(() => blurBackgroundPixels(small, 1, 1, { width: 2000, height: 2001 }), 'BLURBG-1004')
    expectCode(() => blurBackgroundPixels(small, 1, 1, { width: 1080, height: 1080, blurRadius: 64 }), 'BLURBG-1004')
    expectCode(() => blurBackgroundPixels(small, 1, 1, {}, { shouldCancel: () => true }), 'BLURBG-9001')
  })
})
