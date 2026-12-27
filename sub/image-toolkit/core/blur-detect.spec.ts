import { describe, expect, it } from 'vitest'

import { analyzeBlurPixels, BLUR_ALPHA_SEMANTICS, BLUR_NOTICE, BLUR_SAMPLE_EDGE, DEFAULT_BLUR_DETECT_CONFIG, normalizeBlurDetectConfig } from './blur-detect'

function checkerboard(size: number, alpha = 255, semi = false): Uint8ClampedArray {
  const data = new Uint8ClampedArray(size * size * 4)
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const v = (x + y) % 2 === 0 ? 0 : 255
      data.set([v, v, v, semi ? (x + y) % 2 === 0 ? 128 : alpha : alpha], (y * size + x) * 4)
    }
  }
  return data
}

function boxBlurRgb(source: Uint8ClampedArray, size: number, radius: number): Uint8ClampedArray {
  let current = new Uint8ClampedArray(source)
  for (let pass = 0; pass < radius; pass += 1) {
    const next = new Uint8ClampedArray(current)
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        let sum = 0
        let count = 0
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            const nx = x + dx
            const ny = y + dy
            if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue
            sum += current[(ny * size + nx) * 4]
            count += 1
          }
        }
        next[(y * size + x) * 4] = Math.round(sum / count)
        next[(y * size + x) * 4 + 1] = Math.round(sum / count)
        next[(y * size + x) * 4 + 2] = Math.round(sum / count)
      }
    }
    current = next
  }
  return current
}

describe('blur-detect config', () => {
  it('normalizes threshold and warns/clamps invalid values', () => {
    expect(normalizeBlurDetectConfig({ threshold: 250 })).toEqual({ config: { threshold: 250 }, warnings: [] })
    expect(normalizeBlurDetectConfig({ threshold: 999999 })).toEqual({
      config: { threshold: 100000 },
      warnings: [{ field: 'threshold', reason: 'clamped-0-100000' }],
    })
    expect(normalizeBlurDetectConfig({ threshold: -5 })).toEqual({
      config: { threshold: 0 },
      warnings: [{ field: 'threshold', reason: 'clamped-0-100000' }],
    })
    expect(normalizeBlurDetectConfig({ threshold: 'bad' })).toEqual({
      config: DEFAULT_BLUR_DETECT_CONFIG,
      warnings: [{ field: 'threshold', reason: 'expected-number' }],
    })
    expect(normalizeBlurDetectConfig([]).warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
  })
})

describe('analyzeBlurPixels', () => {
  it('ranks the same synthetic sharp image above its blurred version with a configurable threshold', () => {
    const sharp = checkerboard(16)
    const blurred = boxBlurRgb(sharp, 16, 2)
    const sharpResult = analyzeBlurPixels(sharp, 16, 16, 1000)
    const blurredResult = analyzeBlurPixels(blurred, 16, 16, 1000)
    expect(sharpResult.score).toBeGreaterThan(blurredResult.score * 20)
    expect(sharpResult.kind).toBe('sharp')
    expect(blurredResult.kind).toBe('blurred')
    expect(sharpResult.blurred).toBe(false)
    expect(blurredResult.blurred).toBe(true)
    expect(sharpResult.sampleEdge).toBe(BLUR_SAMPLE_EDGE)
    expect(sharpResult.validNeighborhoods).toBe(14 * 14)
    expect(analyzeBlurPixels(sharp, 16, 16, 0).kind).toBe('sharp')
    expect(BLUR_ALPHA_SEMANTICS).toContain('alpha=0')
    expect(BLUR_NOTICE).toContain('not guarantee')
  })

  it('ignores alpha=0 pixels, includes alpha>0 pixels and classifies all-transparent images separately', () => {
    const transparent = new Uint8ClampedArray(4 * 4 * 4)
    const empty = analyzeBlurPixels(transparent, 4, 4, 100)
    expect(empty).toMatchObject({ score: 0, blurred: false, kind: 'transparent', visiblePixels: 0, transparentPixels: 16, validNeighborhoods: 0 })

    const semi = analyzeBlurPixels(checkerboard(8, 255, true), 8, 8, 1000)
    expect(semi.kind).toBe('sharp')
    expect(semi.transparentPixels).toBe(0)
    expect(semi.partialPixels).toBe(32)
    expect(semi.opaquePixels).toBe(32)
    expect(semi.visiblePixels).toBe(64)

    const bordered = new Uint8ClampedArray(6 * 6 * 4)
    const inner = checkerboard(4)
    for (let y = 0; y < 4; y += 1) {
      for (let x = 0; x < 4; x += 1) {
        bordered.set(inner.subarray((y * 4 + x) * 4, (y * 4 + x + 1) * 4), ((y + 1) * 6 + (x + 1)) * 4)
      }
    }
    const borderedResult = analyzeBlurPixels(bordered, 6, 6, 100)
    expect(borderedResult.transparentPixels).toBe(20)
    expect(borderedResult.visiblePixels).toBe(16)
    expect(borderedResult.validNeighborhoods).toBe(4)
  })

  it('area-box samples large images to a consistent 256 px longest edge', () => {
    const size = 512
    const data = new Uint8ClampedArray(size * size * 4)
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const v = Math.round((x / (size - 1)) * 255)
        data.set([v, v, v, 255], (y * size + x) * 4)
      }
    }
    const result = analyzeBlurPixels(data, size, size)
    expect([result.sampleWidth, result.sampleHeight, result.sampleEdge]).toEqual([256, 256, 256])
    expect(result.totalPixels).toBe(size * size)
    expect(result.visiblePixels).toBe(size * size)
  })
})
