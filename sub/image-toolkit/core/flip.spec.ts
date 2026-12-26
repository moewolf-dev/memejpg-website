import { describe, expect, it } from 'vitest'

import { DEFAULT_FLIP_CONFIG, flipPixels, normalizeFlipConfig } from './flip'

function pixels(list: number[][]): Uint8ClampedArray {
  return new Uint8ClampedArray(list.flat())
}

describe('batch flip and mirror', () => {
  it('mirrors horizontal, vertical and both axes with exact RGBA and alpha', () => {
    const source = pixels([
      [255, 0, 0, 255], [0, 255, 0, 128],
      [0, 0, 255, 64], [255, 255, 255, 0],
    ])
    const horizontal = flipPixels(source, 2, 2, { horizontal: true, vertical: false })
    expect(Array.from(horizontal.data)).toEqual([
      0, 255, 0, 128, 255, 0, 0, 255,
      255, 255, 255, 0, 0, 0, 255, 64,
    ])
    const vertical = flipPixels(source, 2, 2, { horizontal: false, vertical: true })
    expect(Array.from(vertical.data)).toEqual([
      0, 0, 255, 64, 255, 255, 255, 0,
      255, 0, 0, 255, 0, 255, 0, 128,
    ])
    const both = flipPixels(source, 2, 2, { horizontal: true, vertical: true })
    expect(Array.from(both.data)).toEqual([
      255, 255, 255, 0, 0, 0, 255, 64,
      0, 255, 0, 128, 255, 0, 0, 255,
    ])
    expect(both).toMatchObject({ width: 2, height: 2, horizontal: true, vertical: true, totalPixels: 4 })
  })

  it('normalizes config and rejects empty directions or invalid buffers', () => {
    expect(normalizeFlipConfig(undefined)).toEqual({ config: DEFAULT_FLIP_CONFIG, warnings: [] })
    expect(normalizeFlipConfig({ horizontal: 'yes', vertical: true })).toEqual({
      config: { horizontal: true, vertical: true },
      warnings: [{ field: 'horizontal', reason: 'expected-boolean' }],
    })
    expect(normalizeFlipConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
    expect(() => flipPixels(pixels([[1, 2, 3, 4]]), 1, 1, { horizontal: false, vertical: false })).toThrow()
    expect(() => flipPixels(new Uint8ClampedArray(4), 2, 2, DEFAULT_FLIP_CONFIG)).toThrow()
  })
})
