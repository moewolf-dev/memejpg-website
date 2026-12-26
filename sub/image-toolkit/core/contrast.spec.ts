import { describe, expect, it } from 'vitest'

import {
  compositeOver,
  contrastRatio,
  contrastReport,
  DEFAULT_CONTRAST_CONFIG,
  formatHex,
  hexToRgba,
  normalizeContrastConfig,
  relativeLuminance,
  samplePixel,
  srgbToLinear,
} from './contrast'

describe('sRGB colour sampling and WCAG contrast', () => {
  it('computes sRGB relative luminance and exact contrast ratios', () => {
    expect(srgbToLinear(0)).toBe(0)
    expect(srgbToLinear(255)).toBe(1)
    expect(relativeLuminance([0, 0, 0])).toBe(0)
    expect(relativeLuminance([255, 255, 255])).toBe(1)
    expect(contrastRatio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 10)
    expect(contrastRatio([255, 255, 255], [0, 0, 0])).toBeCloseTo(21, 10)
    expect(contrastRatio([118, 118, 118], [255, 255, 255])).toBeCloseTo(4.5422, 3)
    expect(contrastRatio([119, 119, 119], [255, 255, 255])).toBeCloseTo(4.4781, 3)
    expect(contrastRatio([255, 0, 0], [255, 255, 255])).toBeCloseTo(3.9985, 3)
    expect(formatHex([0, 15, 255])).toBe('#000fff')
  })

  it('composites transparent samples over the explicit backdrop and reports thresholds', () => {
    expect(compositeOver({ r: 255, g: 0, b: 0, a: 128 }, '#ffffff')).toEqual([255, 127, 127])
    expect(compositeOver({ r: 255, g: 0, b: 0, a: 128 }, '#000000')).toEqual([128, 0, 0])
    expect(compositeOver({ r: 10, g: 20, b: 30, a: 0 }, '#123456')).toEqual([18, 52, 86])
    const report = contrastReport({ r: 0, g: 0, b: 0, a: 255 }, { r: 255, g: 255, b: 255, a: 255 }, '#ffffff')
    expect(report.ratio).toBeCloseTo(21, 10)
    expect(report.thresholds).toEqual({ normalAA: true, normalAAA: true, largeAA: true, largeAAA: true })
    expect(report.text.hex).toBe('#000000')
    expect(report.background.hex).toBe('#ffffff')
    const transparent = contrastReport({ r: 0, g: 0, b: 0, a: 0 }, { r: 255, g: 255, b: 255, a: 255 }, '#123456')
    expect(transparent.text).toMatchObject({ hex: '#123456', alpha: 0 })
    expect(transparent.ratio).toBeLessThan(21)
    const mid = contrastReport({ r: 119, g: 119, b: 119, a: 255 }, { r: 255, g: 255, b: 255, a: 255 }, '#ffffff')
    expect(mid.thresholds).toEqual({ normalAA: false, normalAAA: false, largeAA: true, largeAAA: false })
  })

  it('samples pixels with bounds checks and normalizes config', () => {
    const data = new Uint8ClampedArray([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16])
    expect(samplePixel(data, 2, 2, 1, 1)).toEqual({ r: 13, g: 14, b: 15, a: 16 })
    expect(() => samplePixel(data, 2, 2, 2, 0)).toThrow()
    expect(hexToRgba('#AbC')).toBeNull()
    expect(hexToRgba('#aabbcc')).toEqual({ r: 170, g: 187, b: 204, a: 255 })
    expect(normalizeContrastConfig(undefined)).toEqual({ config: DEFAULT_CONTRAST_CONFIG, warnings: [] })
    expect(normalizeContrastConfig({ backdrop: 'white', text: '#112233', background: '#445566', active: 'other' })).toEqual({
      config: { backdrop: '#ffffff', text: '#112233', background: '#445566', active: 'text' },
      warnings: [
        { field: 'backdrop', reason: 'expected-hex-color' },
        { field: 'active', reason: 'expected-text-or-background' },
      ],
    })
    expect(normalizeContrastConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
  })
})
