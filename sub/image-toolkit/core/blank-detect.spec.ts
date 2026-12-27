import { describe, expect, it } from 'vitest'

import { analyzeBlankPixels, DEFAULT_BLANK_DETECT_CONFIG, normalizeBlankDetectConfig } from './blank-detect'

describe('blank-detect config', () => {
  it('clamps tolerance to 0..64 and warns on invalid fields', () => {
    expect(normalizeBlankDetectConfig({ tolerance: 99 })).toEqual({
      config: { tolerance: 64 },
      warnings: [{ field: 'tolerance', reason: 'clamped-0-64' }],
    })
    expect(normalizeBlankDetectConfig({ tolerance: -3 })).toEqual({
      config: { tolerance: 0 },
      warnings: [{ field: 'tolerance', reason: 'clamped-0-64' }],
    })
    expect(normalizeBlankDetectConfig({ tolerance: 3.4 })).toEqual({
      config: { tolerance: 3 },
      warnings: [{ field: 'tolerance', reason: 'clamped-0-64' }],
    })
    expect(normalizeBlankDetectConfig({ tolerance: 'bad' })).toEqual({
      config: DEFAULT_BLANK_DETECT_CONFIG,
      warnings: [{ field: 'tolerance', reason: 'expected-number' }],
    })
    expect(normalizeBlankDetectConfig([])).toEqual({
      config: DEFAULT_BLANK_DETECT_CONFIG,
      warnings: [{ field: 'config', reason: 'expected-object' }],
    })
  })
})

describe('analyzeBlankPixels', () => {
  it('detects exact solid visible pixels as uniform blank with alpha statistics', () => {
    const source = new Uint8ClampedArray([
      51, 102, 153, 255,
      51, 102, 153, 128,
    ])
    const result = analyzeBlankPixels(source, 2, 1, 0)
    expect(result).toMatchObject({
      width: 2,
      height: 1,
      blank: true,
      kind: 'uniform',
      tolerance: 0,
      dominantColor: '#336699',
      meanRgb: [51, 102, 153],
      maxDeviation: 0,
      transparentPixels: 0,
      partialPixels: 1,
      opaquePixels: 1,
      visiblePixels: 2,
      totalPixels: 2,
      transparentRatio: 0,
    })
  })

  it('applies tolerance reproducibly to near-uniform pixels', () => {
    const source = new Uint8ClampedArray([
      100, 100, 100, 255,
      110, 100, 100, 255,
    ])
    expect(analyzeBlankPixels(source, 2, 1, 5)).toMatchObject({ blank: true, kind: 'uniform', meanRgb: [105, 100, 100], maxDeviation: 5, dominantColor: '#696464' })
    expect(analyzeBlankPixels(source, 2, 1, 4)).toMatchObject({ blank: false, kind: 'content', meanRgb: [105, 100, 100], maxDeviation: 5 })
  })

  it('ignores alpha=0 pixels for colour uniformity and reports transparent-only blanks explicitly', () => {
    const transparent = new Uint8ClampedArray([
      255, 0, 0, 0,
      0, 255, 0, 0,
    ])
    expect(analyzeBlankPixels(transparent, 2, 1, 0)).toMatchObject({
      blank: true,
      kind: 'transparent',
      dominantColor: '#000000',
      meanRgb: [0, 0, 0],
      maxDeviation: 0,
      transparentPixels: 2,
      partialPixels: 0,
      opaquePixels: 0,
      visiblePixels: 0,
      totalPixels: 2,
      transparentRatio: 1,
    })
    const half = new Uint8ClampedArray([
      200, 10, 20, 255,
      200, 10, 20, 64,
      0, 0, 0, 0,
      0, 0, 0, 0,
    ])
    expect(analyzeBlankPixels(half, 4, 1, 0)).toMatchObject({
      blank: true,
      kind: 'uniform',
      dominantColor: '#c80a14',
      transparentPixels: 2,
      partialPixels: 1,
      opaquePixels: 1,
      visiblePixels: 2,
      transparentRatio: 0.5,
    })
    const mixed = new Uint8ClampedArray([
      200, 10, 20, 255,
      10, 200, 20, 255,
      0, 0, 0, 0,
    ])
    expect(analyzeBlankPixels(mixed, 3, 1, 64)).toMatchObject({ blank: false, kind: 'content', transparentPixels: 1, visiblePixels: 2 })
  })

  it('rejects invalid pixel buffers', () => {
    expect(() => analyzeBlankPixels(new Uint8ClampedArray(3), 2, 1)).toThrow('invalid pixel buffer')
  })
})
