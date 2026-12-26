import { describe, expect, it } from 'vitest'

import { CLIP_HIGH, CLIP_LOW, computeHistogram, DEFAULT_HISTOGRAM_CONFIG, MAX_HISTOGRAM_SAMPLES, normalizeHistogramConfig } from './histogram'

function rgba(pixels: number[][]): Uint8ClampedArray {
  return new Uint8ClampedArray(pixels.flat())
}

describe('histogram computation', () => {
  it('counts exact RGB, Rec.709 luminance, clipping and skipped transparent pixels', () => {
    const result = computeHistogram(
      rgba([
        [255, 0, 0, 255],
        [0, 255, 0, 255],
        [0, 0, 255, 255],
        [255, 255, 255, 255],
        [5, 0, 2, 255],
        [255, 0, 0, 0],
      ]),
      3,
      2,
    )
    expect(result).toMatchObject({
      width: 3,
      height: 2,
      totalPixels: 6,
      includedPixels: 5,
      sampled: false,
      clippedHighlights: 4,
      clippedShadows: 1,
    })
    // red luma 54, green 182, blue 18, white 255, near-black (5,0,2) -> 1
    expect(result.luminance[54]).toBe(1)
    expect(result.luminance[182]).toBe(1)
    expect(result.luminance[18]).toBe(1)
    expect(result.luminance[255]).toBe(1)
    expect(result.luminance[1]).toBe(1)
    expect(result.luminance.reduce((sum, count) => sum + count, 0)).toBe(5)
    expect(result.meanLuma).toBe(Number(((54 + 182 + 18 + 255 + 1) / 5).toFixed(2)))
    expect(result.red[255]).toBe(2)
    expect(result.red[0]).toBe(2)
    expect(result.green[255]).toBe(2)
    expect(result.blue[255]).toBe(2)
    expect(result.blue[0]).toBe(2)
    expect(result.blue[2]).toBe(1)
    expect(result.red.reduce((sum, count) => sum + count, 0)).toBe(5)
    expect(result.red[255]).toBeGreaterThan(0)
  })

  it('reports real histogram counts and histogram-renderable bins', () => {
    const result = computeHistogram(
      rgba([
        [255, 255, 255, 255],
        [255, 255, 255, 255],
        [0, 0, 0, 255],
        [0, 0, 0, 255],
      ]),
      2,
      2,
    )
    expect(result.clippedHighlights).toBe(2)
    expect(result.clippedShadows).toBe(2)
    expect(result.meanLuma).toBe(127.5)
    expect(result.red[255]).toBe(2)
    expect(result.red[0]).toBe(2)
    expect(result.luminance[255]).toBe(2)
    expect(result.luminance[0]).toBe(2)
    expect([result.red, result.green, result.blue, result.luminance].every((bins) => bins.length === 256)).toBe(true)
    expect(CLIP_HIGH).toBe(250)
    expect(CLIP_LOW).toBe(5)
  })

  it('handles all-transparent images without dividing by zero', () => {
    const result = computeHistogram(rgba([[255, 0, 0, 0], [0, 255, 0, 0]]), 2, 1)
    expect(result).toMatchObject({ includedPixels: 0, meanLuma: 0, clippedHighlights: 0, clippedShadows: 0 })
    expect(result.red.reduce((sum, count) => sum + count, 0)).toBe(0)
  })

  it('samples deterministically when the image exceeds maxSamples', () => {
    const pixels: number[][] = []
    for (let index = 0; index < 100; index += 1) pixels.push([index, index, index, 255])
    const result = computeHistogram(rgba(pixels), 10, 10, 10)
    expect(result).toMatchObject({ totalPixels: 100, includedPixels: 10, sampled: true })
    // step = 10: samples indices 0, 10, ..., 90
    for (let index = 0; index < 100; index += 10) expect(result.red[index]).toBe(1)
    expect(result.red.reduce((sum, count) => sum + count, 0)).toBe(10)
    expect(MAX_HISTOGRAM_SAMPLES).toBe(1_000_000)
  })

  it('normalizes configuration and rejects invalid pixel buffers', () => {
    expect(normalizeHistogramConfig(undefined)).toEqual({ config: DEFAULT_HISTOGRAM_CONFIG, warnings: [] })
    expect(normalizeHistogramConfig({})).toEqual({ config: {}, warnings: [] })
    expect(normalizeHistogramConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
    expect(normalizeHistogramConfig([]).warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
    expect(() => computeHistogram(new Uint8ClampedArray(4), 0, 1)).toThrow()
    expect(() => computeHistogram(new Uint8ClampedArray(4), 2, 2)).toThrow()
  })
})
