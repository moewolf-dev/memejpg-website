import { describe, expect, it } from 'vitest'

import {
  DEFAULT_CHANNEL_MERGE_CONFIG,
  mergeChannels,
  normalizeChannelMergeConfig,
  type GrayChannelSource,
} from './channel-merge'

function gray(list: number[][]): GrayChannelSource {
  return {
    width: list[0].length,
    height: list.length,
    data: new Uint8ClampedArray(list.flatMap((row) => row.flatMap((value) => [value, value, value, 255]))),
  }
}

describe('channel-merge', () => {
  it('normalizes alpha flag and rejects invalid config fields', () => {
    expect(normalizeChannelMergeConfig({ alpha: true })).toEqual({ config: { alpha: true }, warnings: [] })
    expect(normalizeChannelMergeConfig({ alpha: 1 })).toEqual({
      config: DEFAULT_CHANNEL_MERGE_CONFIG,
      warnings: [{ field: 'alpha', reason: 'expected-boolean' }],
    })
    expect(normalizeChannelMergeConfig([]).warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
    expect(DEFAULT_CHANNEL_MERGE_CONFIG).toEqual({ alpha: false })
  })

  it('merges R/G/B grayscale sources into an opaque color PNG and extracts exact channel values', () => {
    const red = gray([[255, 10], [0, 100]])
    const green = gray([[0, 20], [255, 150]])
    const blue = gray([[0, 30], [0, 200]])
    const result = mergeChannels([red, green, blue], { alpha: false })
    expect([result.width, result.height, result.channels, result.hasAlpha, result.opaquePixels]).toEqual([2, 2, 3, false, 4])
    expect(Array.from(result.data)).toEqual([
      255, 0, 0, 255,
      10, 20, 30, 255,
      0, 255, 0, 255,
      100, 150, 200, 255,
    ])
  })

  it('uses the fourth grayscale source as alpha, preserves core RGBA channel math at alpha=0 and reports exact counts', () => {
    const red = gray([[10, 20], [30, 40]])
    const green = gray([[50, 60], [70, 80]])
    const blue = gray([[90, 100], [110, 120]])
    const alpha = gray([[0, 51], [51, 255]])
    const result = mergeChannels([red, green, blue, alpha], { alpha: true })
    expect([result.channels, result.hasAlpha]).toEqual([4, true])
    expect(result).toMatchObject({ transparentPixels: 1, partialAlphaPixels: 2, opaquePixels: 1 })
    // The core computes every RGB channel independently of alpha (including hidden RGB under alpha=0);
    // browser Canvas/PNG serialization may discard hidden RGB for transparent pixels.
    expect(Array.from(result.data)).toEqual([
      10, 50, 90, 0,
      20, 60, 100, 51,
      30, 70, 110, 51,
      40, 80, 120, 255,
    ])
  })

  it('ignores source alpha and uses Rec.709 luma for non-grayscale RGB sources', () => {
    const source = (r: number, g: number, b: number, a: number): GrayChannelSource => ({
      width: 1,
      height: 1,
      data: new Uint8ClampedArray([r, g, b, a]),
    })
    const result = mergeChannels([source(255, 0, 0, 0), source(0, 255, 0, 0), source(0, 0, 255, 0)], { alpha: false })
    expect(Array.from(result.data)).toEqual([54, 182, 18, 255])
  })

  it('rejects wrong file count and mismatched dimensions instead of cropping', () => {
    const source = gray([[1]])
    expect(() => mergeChannels([source, source], { alpha: false })).toThrow(/exactly 3/)
    expect(() => mergeChannels([source, source, source, source], { alpha: false })).toThrow(/exactly 3/)
    expect(() => mergeChannels([source, source, source], { alpha: true })).toThrow(/exactly 4/)
    expect(() => mergeChannels([source, gray([[1, 2]]), source], { alpha: false })).toThrow(/identical dimensions/)
    expect(() => mergeChannels([{ width: 1, height: 1, data: new Uint8ClampedArray(3) }, source, source], { alpha: false })).toThrow()
  })
})
