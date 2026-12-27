import { describe, expect, it } from 'vitest'

import { addBorderPixels, DEFAULT_BORDER_CONFIG, normalizeBorderConfig } from './border'

describe('border config', () => {
  it('clamps sides, normalizes colors and warns on invalid fields', () => {
    expect(normalizeBorderConfig({ top: -4, right: 5000, bottom: 3.4, left: 2, color: '#AbCdEf', transparent: 'yes' })).toEqual({
      config: { ...DEFAULT_BORDER_CONFIG, top: 0, right: 4096, bottom: 3, left: 2, color: '#abcdef' },
      warnings: [
        { field: 'top', reason: 'clamped-0-4096' },
        { field: 'right', reason: 'clamped-0-4096' },
        { field: 'bottom', reason: 'clamped-0-4096' },
        { field: 'transparent', reason: 'expected-boolean' },
      ],
    })
    expect(normalizeBorderConfig('bad')).toEqual({
      config: DEFAULT_BORDER_CONFIG,
      warnings: [{ field: 'config', reason: 'expected-object' }],
    })
  })
})

describe('addBorderPixels', () => {
  it('adds opaque borders around unchanged source pixels and alpha', () => {
    const source = new Uint8ClampedArray([
      255, 0, 0, 255,
      0, 255, 0, 128,
      0, 0, 255, 64,
      255, 255, 255, 0,
    ])
    const result = addBorderPixels(source, 2, 2, { top: 1, right: 2, bottom: 3, left: 4, color: '#102030', transparent: false })
    expect(result).toMatchObject({
      width: 8,
      height: 6,
      inputWidth: 2,
      inputHeight: 2,
      top: 1,
      right: 2,
      bottom: 3,
      left: 4,
      color: '#102030',
      transparent: false,
      borderPixels: 48 - 4,
      totalPixels: 48,
    })
    const pixel = (x: number, y: number) => Array.from(result.data.subarray((y * result.width + x) * 4, (y * result.width + x) * 4 + 4))
    expect(pixel(0, 0)).toEqual([16, 32, 48, 255])
    expect(pixel(4, 1)).toEqual([255, 0, 0, 255])
    expect(pixel(5, 1)).toEqual([0, 255, 0, 128])
    expect(pixel(4, 2)).toEqual([0, 0, 255, 64])
    expect(pixel(5, 2)).toEqual([255, 255, 255, 0])
    expect(pixel(6, 0)).toEqual([16, 32, 48, 255])
    expect(pixel(0, 5)).toEqual([16, 32, 48, 255])
  })

  it('supports transparent borders and rejects all-zero sides', () => {
    const source = new Uint8ClampedArray([1, 2, 3, 4])
    const result = addBorderPixels(source, 1, 1, { top: 1, right: 0, bottom: 0, left: 1, color: '#ffffff', transparent: true })
    expect(result.width).toBe(2)
    expect(result.height).toBe(2)
    expect(Array.from(result.data.subarray(0, 4))).toEqual([0, 0, 0, 0])
    expect(Array.from(result.data.subarray(12, 16))).toEqual([1, 2, 3, 4])
    expect(() => addBorderPixels(source, 1, 1, { ...DEFAULT_BORDER_CONFIG, top: 0, right: 0, bottom: 0, left: 0 })).toThrow('at least one border')
  })
})
