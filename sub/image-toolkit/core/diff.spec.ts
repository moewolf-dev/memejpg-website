import { describe, expect, it } from 'vitest'

import { DEFAULT_DIFF_CONFIG, hexToRgb, normalizeDiffConfig, normalizeHexColor, runPixelDiff } from './diff'

function solid(width: number, height: number, rgba: [number, number, number, number]): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let index = 0; index < width * height; index += 1) data.set(rgba, index * 4)
  return data
}

describe('pixel diff', () => {
  it('counts mismatched pixels and paints the highlight colour', () => {
    const a = solid(4, 4, [0, 0, 0, 255])
    const b = solid(4, 4, [0, 0, 0, 255])
    b.set([255, 255, 255, 255], (1 * 4 + 2) * 4)
    const result = runPixelDiff(a, b, 4, 4, { ...DEFAULT_DIFF_CONFIG, threshold: 0, diffColor: '#00ff00' })
    expect(result.diffPixels).toBe(1)
    expect(result.totalPixels).toBe(16)
    expect(result.identical).toBe(false)
    expect(result.percent).toBe(6.25)
    const at = (1 * 4 + 2) * 4
    expect(Array.from(result.diff.slice(at, at + 4))).toEqual([0, 255, 0, 255])
  })

  it('dims unchanged pixels towards white', () => {
    const a = solid(2, 2, [0, 0, 0, 255])
    const result = runPixelDiff(a, new Uint8ClampedArray(a), 2, 2, DEFAULT_DIFF_CONFIG)
    expect(Array.from(result.diff.slice(0, 4))).toEqual([199, 199, 199, 255])
  })

  it('reports identical images as identical', () => {
    const a = solid(3, 2, [12, 34, 56, 255])
    const result = runPixelDiff(a, new Uint8ClampedArray(a), 3, 2, DEFAULT_DIFF_CONFIG)
    expect(result).toMatchObject({ diffPixels: 0, percent: 0, identical: true })
  })

  it('respects the threshold and alpha differences', () => {
    const a = solid(2, 2, [100, 100, 100, 255])
    const b = solid(2, 2, [120, 100, 100, 255])
    expect(runPixelDiff(a, b, 2, 2, { ...DEFAULT_DIFF_CONFIG, threshold: 0.1 }).identical).toBe(true)
    expect(runPixelDiff(a, b, 2, 2, { ...DEFAULT_DIFF_CONFIG, threshold: 0.05 }).diffPixels).toBe(4)
    const transparent = solid(2, 2, [100, 100, 100, 0])
    expect(runPixelDiff(a, transparent, 2, 2, DEFAULT_DIFF_CONFIG).diffPixels).toBe(4)
  })

  it('rejects undersized buffers and invalid dimensions', () => {
    expect(() => runPixelDiff(new Uint8ClampedArray(4), new Uint8ClampedArray(4), 2, 2, DEFAULT_DIFF_CONFIG)).toThrow()
    expect(() => runPixelDiff(new Uint8ClampedArray(0), new Uint8ClampedArray(0), 0, 0, DEFAULT_DIFF_CONFIG)).toThrow()
  })
})

describe('diff configuration', () => {
  it('parses hex colours and falls back to null for invalid input', () => {
    expect(normalizeHexColor('#FF8800')).toBe('#ff8800')
    expect(normalizeHexColor('00ff00')).toBe('#00ff00')
    expect(normalizeHexColor('red')).toBeNull()
    expect(normalizeHexColor(42)).toBeNull()
    expect(hexToRgb('#102030')).toEqual([16, 32, 48])
  })

  it('clamps numeric fields and reports every invalid field', () => {
    const result = normalizeDiffConfig({ threshold: 3, diffColor: 'not-a-color', mismatch: 'stretch' })
    expect(result.config).toEqual({
      threshold: 1,
      diffColor: '#ff0000',
      mismatch: 'reject',
    })
    expect(result.warnings).toEqual([
      { field: 'threshold', reason: 'clamped-0-1' },
      { field: 'diffColor', reason: 'expected-hex-color' },
      { field: 'mismatch', reason: 'expected-reject-or-pad' },
    ])
    expect(normalizeDiffConfig({ threshold: 'abc' }).warnings[0]).toEqual({ field: 'threshold', reason: 'expected-number' })
    expect(normalizeDiffConfig([]).warnings[0]).toEqual({ field: 'config', reason: 'expected-object' })
  })
})
