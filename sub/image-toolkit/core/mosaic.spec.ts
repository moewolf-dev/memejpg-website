import { describe, expect, it } from 'vitest'

import { clampMosaicRegions, normalizeMosaicConfig, renderMosaic } from './mosaic'

function pixels(width: number, height: number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const at = (y * width + x) * 4
      data[at] = x * 20
      data[at + 1] = y * 20
      data[at + 2] = 100
      data[at + 3] = 255
    }
  }
  return data
}

const pixel = (data: Uint8ClampedArray, width: number, x: number, y: number) =>
  Array.from(data.slice((y * width + x) * 4, (y * width + x) * 4 + 4))

describe('region mosaic', () => {
  it('solid mode writes opaque mask pixels only inside the selection', () => {
    const source = pixels(6, 5)
    const output = renderMosaic(source, 6, 5, {
      mode: 'solid',
      color: '#112233',
      strength: 12,
      regions: [{ x: 1, y: 1, width: 3, height: 2 }],
    })
    expect(Array.from(source.slice(0, 4))).toEqual([0, 0, 100, 255])
    expect(Array.from(output.slice(0, 4))).toEqual([0, 0, 100, 255])
    for (let y = 1; y < 3; y += 1) {
      for (let x = 1; x < 4; x += 1) expect(pixel(output, 6, x, y)).toEqual([17, 34, 51, 255])
    }
    expect(pixel(output, 6, 0, 0)).toEqual(pixel(source, 6, 0, 0))
    expect(pixel(output, 6, 4, 4)).toEqual(pixel(source, 6, 4, 4))
    expect(pixel(output, 6, 5, 2)).toEqual(pixel(source, 6, 5, 2))
  })

  it('solid masking makes transparent pixels fully opaque inside the selection', () => {
    const source = new Uint8ClampedArray([0, 0, 0, 0, 10, 20, 30, 0, 40, 50, 60, 255, 70, 80, 90, 255])
    const output = renderMosaic(source, 2, 2, {
      mode: 'solid',
      color: '#ffffff',
      strength: 12,
      regions: [{ x: 0, y: 0, width: 1, height: 1 }],
    })
    expect(pixel(output, 2, 0, 0)).toEqual([255, 255, 255, 255])
    expect(pixel(output, 2, 1, 1)).toEqual([70, 80, 90, 255])
  })

  it('pixelate and blur change the selection without touching outside pixels', () => {
    const source = pixels(8, 8)
    const rect = [{ x: 2, y: 2, width: 4, height: 4 }]
    const pixelated = renderMosaic(source, 8, 8, { mode: 'pixelate', color: '#000000', strength: 2, regions: rect })
    const blurred = renderMosaic(source, 8, 8, { mode: 'blur', color: '#000000', strength: 2, regions: rect })
    expect(pixelated).not.toEqual(source)
    expect(blurred).not.toEqual(source)
    expect(pixel(pixelated, 8, 0, 0)).toEqual(pixel(source, 8, 0, 0))
    expect(pixel(blurred, 8, 7, 7)).toEqual(pixel(source, 8, 7, 7))
    expect(pixel(pixelated, 8, 5, 5)[3]).toBe(255)
    expect(pixel(blurred, 8, 5, 5)[3]).toBe(255)
  })

  it('clamps regions to image bounds and normalizes config', () => {
    expect(clampMosaicRegions([{ x: -5, y: 9, width: 20, height: 20 }], 10, 10)).toEqual([
      { x: 0, y: 9, width: 10, height: 1 },
    ])
    expect(normalizeMosaicConfig(undefined)).toEqual({
      config: { mode: 'solid', color: '#000000', strength: 12, regions: [] },
      warnings: [],
    })
    const bad = normalizeMosaicConfig({ mode: 'smear', color: 'red', strength: 999, regions: 'bad' })
    expect(bad.config).toEqual({ mode: 'solid', color: '#000000', strength: 64, regions: [] })
    expect(bad.warnings.length).toBeGreaterThanOrEqual(3)
    expect(normalizeMosaicConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
  })
})
