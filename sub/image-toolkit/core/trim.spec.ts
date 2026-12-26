import { describe, expect, it } from 'vitest'

import { ToolkitError } from './errors'
import { cropRgba, DEFAULT_TRIM_CONFIG, normalizeTrimConfig, trimBounds } from './trim'

function canvas(width: number, height: number, fill: [number, number, number, number]): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let index = 0; index < width * height; index += 1) data.set(fill, index * 4)
  return data
}

function paint(data: Uint8ClampedArray, width: number, x: number, y: number, rgba: [number, number, number, number]): void {
  data.set(rgba, (y * width + x) * 4)
}

describe('transparent border trimming', () => {
  it('finds the tight alpha bounding box and removes transparent margins', () => {
    const data = canvas(5, 4, [0, 0, 0, 0])
    for (let y = 1; y <= 2; y += 1) {
      for (let x = 1; x <= 3; x += 1) paint(data, 5, x, y, [200, 100, 50, 255])
    }
    const bounds = trimBounds(data, 5, 4, { mode: 'transparent', tolerance: 16 })
    expect(bounds).toEqual({
      x: 1,
      y: 1,
      width: 3,
      height: 2,
      trimmed: true,
      removed: { left: 1, top: 1, right: 1, bottom: 1 },
    })
    const cropped = cropRgba(data, 5, bounds)
    expect(cropped).toHaveLength(3 * 2 * 4)
    expect(Array.from(cropped.slice(0, 4))).toEqual([200, 100, 50, 255])
  })

  it('treats faint alpha up to the tolerance as empty', () => {
    const data = canvas(4, 4, [0, 0, 0, 0])
    paint(data, 4, 0, 0, [10, 10, 10, 10])
    paint(data, 4, 2, 2, [10, 10, 10, 255])
    const bounds = trimBounds(data, 4, 4, { mode: 'transparent', tolerance: 16 })
    expect(bounds.x).toBe(2)
    expect(bounds.width).toBe(1)
    const sensitive = trimBounds(data, 4, 4, { mode: 'transparent', tolerance: 5 })
    expect(sensitive.x).toBe(0)
    expect(sensitive.width).toBe(3)
  })

  it('returns an unchanged box when nothing can be trimmed', () => {
    const data = canvas(2, 2, [0, 0, 0, 255])
    expect(trimBounds(data, 2, 2, { mode: 'transparent', tolerance: 0 })).toMatchObject({
      x: 0,
      y: 0,
      width: 2,
      height: 2,
      trimmed: false,
    })
  })

  it('reports an error for fully transparent images', () => {
    const data = canvas(3, 3, [0, 0, 0, 0])
    expect(() => trimBounds(data, 3, 3, { mode: 'transparent', tolerance: 16 })).toThrow(ToolkitError)
  })
})

describe('uniform colour border trimming', () => {
  it('uses the top-left pixel as border colour and trims to differing pixels', () => {
    const data = canvas(6, 5, [245, 245, 245, 255])
    for (let y = 1; y <= 3; y += 1) {
      for (let x = 2; x <= 4; x += 1) paint(data, 6, x, y, [20, 40, 60, 255])
    }
    const bounds = trimBounds(data, 6, 5, { mode: 'color', tolerance: 10 })
    expect(bounds).toMatchObject({
      x: 2,
      y: 1,
      width: 3,
      height: 3,
      removed: { left: 2, top: 1, right: 1, bottom: 1 },
    })
  })

  it('ignores near-border colours within tolerance but stops at larger differences', () => {
    const data = canvas(5, 5, [250, 250, 250, 255])
    paint(data, 5, 4, 4, [240, 240, 240, 255])
    paint(data, 5, 2, 2, [220, 220, 220, 255])
    expect(() => trimBounds(data, 5, 5, { mode: 'color', tolerance: 40 })).toThrow(ToolkitError)
    expect(trimBounds(data, 5, 5, { mode: 'color', tolerance: 20 })).toMatchObject({ x: 2, y: 2, width: 1, height: 1 })
    expect(trimBounds(data, 5, 5, { mode: 'color', tolerance: 5 })).toMatchObject({ x: 2, y: 2, width: 3, height: 3 })
  })

  it('rejects a single solid colour image', () => {
    const data = canvas(4, 4, [10, 20, 30, 255])
    expect(() => trimBounds(data, 4, 4, { mode: 'color', tolerance: 255 })).toThrow(ToolkitError)
  })
})

describe('trim validation and configuration', () => {
  it('throws stable codes for invalid dimensions or short buffers', () => {
    expect(() => trimBounds(new Uint8ClampedArray(0), 0, 4, { mode: 'transparent' })).toThrow(
      expect.objectContaining({ code: 'TRIM-1001' }),
    )
    expect(() => trimBounds(new Uint8ClampedArray(4), 2, 2, { mode: 'transparent' })).toThrow(
      expect.objectContaining({ code: 'TRIM-1002' }),
    )
  })

  it('normalizes config values with clamping warnings', () => {
    expect(normalizeTrimConfig({ mode: 'color', tolerance: 400, format: 'jpeg' })).toEqual({
      config: { mode: 'color', tolerance: 255, format: 'jpeg' },
      warnings: [{ field: 'tolerance', reason: 'clamped-0-255' }],
    })
    expect(normalizeTrimConfig({ mode: 'x', tolerance: 'bad', format: 'webp' })).toEqual({
      config: DEFAULT_TRIM_CONFIG,
      warnings: [
        { field: 'mode', reason: 'expected-transparent-or-color' },
        { field: 'format', reason: 'expected-auto-png-or-jpeg' },
        { field: 'tolerance', reason: 'expected-number' },
      ],
    })
  })
})
