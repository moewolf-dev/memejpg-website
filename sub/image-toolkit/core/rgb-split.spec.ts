import { describe, expect, it } from 'vitest'

import { DEFAULT_RGB_SPLIT_CONFIG, normalizeRgbSplitConfig, RGB_CHANNEL_KEYS, splitRgbChannels } from './rgb-split'

function pixels(list: number[][]): Uint8ClampedArray {
  return new Uint8ClampedArray(list.flat())
}

describe('RGB channel split', () => {
  it('writes independent grayscale channels and preserves source alpha semantics', () => {
    const source = pixels([
      [200, 100, 50, 255],
      [10, 20, 30, 0],
      [255, 0, 128, 128],
      [0, 255, 0, 64],
    ])
    const result = splitRgbChannels(source, 4, 1)
    expect(result.totalPixels).toBe(4)
    expect(result.transparentPixels).toBe(1)
    expect(result.partialAlphaPixels).toBe(2)
    expect(Array.from(result.red)).toEqual([
      200, 200, 200, 255,
      10, 10, 10, 0,
      255, 255, 255, 128,
      0, 0, 0, 64,
    ])
    expect(Array.from(result.green)).toEqual([
      100, 100, 100, 255,
      20, 20, 20, 0,
      0, 0, 0, 128,
      255, 255, 255, 64,
    ])
    expect(Array.from(result.blue)).toEqual([
      50, 50, 50, 255,
      30, 30, 30, 0,
      128, 128, 128, 128,
      0, 0, 0, 64,
    ])
    expect(RGB_CHANNEL_KEYS).toEqual(['red', 'green', 'blue'])
    expect(DEFAULT_RGB_SPLIT_CONFIG).toEqual({})
    expect(normalizeRgbSplitConfig({})).toEqual({ config: {}, warnings: [] })
    expect(normalizeRgbSplitConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
    expect(() => splitRgbChannels(new Uint8ClampedArray(4), 2, 2)).toThrow()
  })
})
