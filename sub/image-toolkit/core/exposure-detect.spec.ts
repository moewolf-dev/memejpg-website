import { describe, expect, it } from 'vitest'

import { analyzeExposurePixels, DEFAULT_EXPOSURE_CONFIG, EXPOSURE_ALPHA_SEMANTICS, normalizeExposureConfig } from './exposure-detect'

describe('exposure-detect config', () => {
  it('normalizes thresholds, clamps and rejects inverted low/high', () => {
    expect(normalizeExposureConfig({ low: 3, high: 250 })).toEqual({ config: { low: 3, high: 250 }, warnings: [] })
    expect(normalizeExposureConfig({ low: -2, high: 999 })).toEqual({
      config: { low: 0, high: 255 },
      warnings: [
        { field: 'low', reason: 'clamped-0-255' },
        { field: 'high', reason: 'clamped-0-255' },
      ],
    })
    expect(normalizeExposureConfig({ low: 200, high: 100 })).toEqual({
      config: DEFAULT_EXPOSURE_CONFIG,
      warnings: [{ field: 'thresholds', reason: 'low-must-be-less-than-high' }],
    })
    expect(normalizeExposureConfig({ low: 'bad' })).toEqual({
      config: DEFAULT_EXPOSURE_CONFIG,
      warnings: [{ field: 'low', reason: 'expected-number' }],
    })
    expect(normalizeExposureConfig([]).warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
  })
})

describe('analyzeExposurePixels', () => {
  it('marks highlight and shadow pixels, preserves normal pixels and ignores alpha=0', () => {
    const source = new Uint8ClampedArray([
      255, 255, 255, 0,
      0, 0, 0, 255,
      255, 255, 255, 255,
      100, 100, 100, 255,
    ])
    const result = analyzeExposurePixels(source, 2, 2, { low: 5, high: 250 })
    expect(Array.from(result.data.subarray(0, 4))).toEqual([255, 255, 255, 0])
    expect(Array.from(result.data.subarray(4, 8))).toEqual([0, 0, 255, 255])
    expect(Array.from(result.data.subarray(8, 12))).toEqual([255, 0, 0, 255])
    expect(Array.from(result.data.subarray(12, 16))).toEqual([100, 100, 100, 255])
    expect(result).toMatchObject({
      width: 2,
      height: 2,
      totalPixels: 4,
      transparentPixels: 1,
      partialPixels: 0,
      opaquePixels: 3,
      evaluatedPixels: 3,
      highlightPixels: 1,
      shadowPixels: 1,
      normalPixels: 1,
      highlightRatio: 0.3333,
      shadowRatio: 0.3333,
      low: 5,
      high: 250,
      luma: 'rec709',
      alphaSemantics: EXPOSURE_ALPHA_SEMANTICS,
      highlightMarker: '#ff0000',
      shadowMarker: '#0000ff',
    })
  })

  it('uses explicit inclusive luma boundaries and treats partial-alpha visible pixels as evaluated', () => {
    const source = new Uint8ClampedArray([
      10, 10, 10, 255,
      11, 11, 11, 255,
      199, 199, 199, 255,
      200, 200, 200, 255,
      255, 255, 255, 128,
      255, 255, 255, 0,
    ])
    const result = analyzeExposurePixels(source, 3, 2, { low: 10, high: 200 })
    expect(Array.from(result.data.subarray(0, 4))).toEqual([0, 0, 255, 255])
    expect(Array.from(result.data.subarray(4, 8))).toEqual([11, 11, 11, 255])
    expect(Array.from(result.data.subarray(8, 12))).toEqual([199, 199, 199, 255])
    expect(Array.from(result.data.subarray(12, 16))).toEqual([255, 0, 0, 255])
    expect(Array.from(result.data.subarray(16, 20))).toEqual([255, 0, 0, 255])
    expect(Array.from(result.data.subarray(20, 24))).toEqual([255, 255, 255, 0])
    expect(result).toMatchObject({
      transparentPixels: 1,
      partialPixels: 1,
      opaquePixels: 4,
      evaluatedPixels: 5,
      shadowPixels: 1,
      highlightPixels: 2,
      normalPixels: 2,
      highlightRatio: 0.4,
      shadowRatio: 0.2,
    })
  })

  it('reports zero ratios when every pixel is transparent', () => {
    const result = analyzeExposurePixels(new Uint8ClampedArray(12), 3, 1, DEFAULT_EXPOSURE_CONFIG)
    expect(result).toMatchObject({
      transparentPixels: 3,
      evaluatedPixels: 0,
      highlightPixels: 0,
      shadowPixels: 0,
      normalPixels: 0,
      highlightRatio: 0,
      shadowRatio: 0,
    })
  })
})
