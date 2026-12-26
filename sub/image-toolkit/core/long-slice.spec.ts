import { describe, expect, it } from 'vitest'

import {
  DEFAULT_LONG_SLICE_CONFIG,
  longSliceRanges,
  MAX_LONG_INPUT_EDGE,
  MAX_LONG_INPUT_PIXELS,
  MAX_LONG_SLICES,
  MAX_LONG_SLICE_HEIGHT,
  MIN_LONG_SLICE_HEIGHT,
  normalizeLongSliceConfig,
} from './long-slice'

describe('long image slice ranges', () => {
  it('covers every row exactly once with a tail slice', () => {
    expect(longSliceRanges(250, 100)).toEqual([
      { index: 1, y: 0, height: 100 },
      { index: 2, y: 100, height: 100 },
      { index: 3, y: 200, height: 50 },
    ])
    expect(longSliceRanges(300, 100)).toEqual([
      { index: 1, y: 0, height: 100 },
      { index: 2, y: 100, height: 100 },
      { index: 3, y: 200, height: 100 },
    ])
    expect(longSliceRanges(50, 100)).toEqual([{ index: 1, y: 0, height: 50 }])
    expect(longSliceRanges(0, 100)).toEqual([])
    expect(longSliceRanges(100, 0)).toEqual([])
  })

  it('normalizes config with clamps and warns on invalid values', () => {
    expect(normalizeLongSliceConfig(undefined)).toEqual({ config: DEFAULT_LONG_SLICE_CONFIG, warnings: [] })
    expect(normalizeLongSliceConfig({ height: 500, format: 'jpeg' })).toEqual({
      config: { height: 500, format: 'jpeg' },
      warnings: [],
    })
    const clamped = normalizeLongSliceConfig({ height: 1, format: 'bmp' })
    expect(clamped.config).toEqual({ height: MIN_LONG_SLICE_HEIGHT, format: 'png' })
    expect(clamped.warnings.map((warning) => warning.field)).toEqual(['height', 'format'])
    expect(normalizeLongSliceConfig({ height: 99999 }).config.height).toBe(MAX_LONG_SLICE_HEIGHT)
    expect(normalizeLongSliceConfig({ height: 'NaN' }).warnings).toEqual([{ field: 'height', reason: 'expected-number' }])
    expect(normalizeLongSliceConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
    expect(MAX_LONG_SLICES).toBe(50)
    expect(MAX_LONG_INPUT_EDGE).toBe(16_384)
    expect(MAX_LONG_INPUT_PIXELS).toBe(24_000_000)
  })
})
