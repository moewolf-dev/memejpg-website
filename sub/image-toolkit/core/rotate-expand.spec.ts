import { describe, expect, it } from 'vitest'

import { MAX_ROTATE_EDGE, MAX_ROTATE_PIXELS, normalizeRotateExpandConfig, rotateExpandPixels } from './rotate-expand'

const STRIP = new Uint8ClampedArray([
  255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 128,
])

function pixel(data: Uint8ClampedArray, width: number, x: number, y: number): number[] {
  const at = (y * width + x) * 4
  return Array.from(data.subarray(at, at + 4))
}

describe('rotateExpandPixels', () => {
  it('rotates a 3x1 strip by +45 and -45 onto opposite diagonals with transparent background', () => {
    const plus = rotateExpandPixels(STRIP, 3, 1, { angle: 45 })
    expect([plus.width, plus.height]).toEqual([3, 3])
    expect(plus.mappedPixels).toBe(3)
    expect(plus.backgroundPixels).toBe(6)
    expect(pixel(plus.data, 3, 0, 0)).toEqual([255, 0, 0, 255])
    expect(pixel(plus.data, 3, 1, 1)).toEqual([0, 255, 0, 255])
    expect(pixel(plus.data, 3, 2, 2)).toEqual([0, 0, 255, 128])
    for (const [x, y] of [[1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2]]) {
      expect(pixel(plus.data, 3, x, y)).toEqual([0, 0, 0, 0])
    }
    const minus = rotateExpandPixels(STRIP, 3, 1, { angle: -45 })
    expect([minus.width, minus.height]).toEqual([3, 3])
    expect(pixel(minus.data, 3, 2, 0)).toEqual([0, 0, 255, 128])
    expect(pixel(minus.data, 3, 1, 1)).toEqual([0, 255, 0, 255])
    expect(pixel(minus.data, 3, 0, 2)).toEqual([255, 0, 0, 255])
    for (const [x, y] of [[0, 0], [1, 0], [2, 1], [1, 2], [2, 2], [0, 1]]) {
      expect(pixel(minus.data, 3, x, y)).toEqual([0, 0, 0, 0])
    }
  })

  it('keeps right angles exact without trig rounding and preserves alpha', () => {
    const zero = rotateExpandPixels(STRIP, 3, 1, { angle: 0 })
    expect([zero.width, zero.height]).toEqual([3, 1])
    expect(Array.from(zero.data)).toEqual(Array.from(STRIP))
    const cw = rotateExpandPixels(STRIP, 3, 1, { angle: 90 })
    expect([cw.width, cw.height]).toEqual([1, 3])
    expect(pixel(cw.data, 1, 0, 0)).toEqual([255, 0, 0, 255])
    expect(pixel(cw.data, 1, 0, 1)).toEqual([0, 255, 0, 255])
    expect(pixel(cw.data, 1, 0, 2)).toEqual([0, 0, 255, 128])
    const half = rotateExpandPixels(STRIP, 3, 1, { angle: 180 })
    expect([half.width, half.height]).toEqual([3, 1])
    expect(pixel(half.data, 3, 0, 0)).toEqual([0, 0, 255, 128])
    expect(pixel(half.data, 3, 2, 0)).toEqual([255, 0, 0, 255])
    const ccw = rotateExpandPixels(STRIP, 3, 1, { angle: -90 })
    expect([ccw.width, ccw.height]).toEqual([1, 3])
    expect(pixel(ccw.data, 1, 0, 0)).toEqual([0, 0, 255, 128])
    expect(pixel(ccw.data, 1, 0, 2)).toEqual([255, 0, 0, 255])
    expect(rotateExpandPixels(STRIP, 3, 1, { angle: 450 }).data).toEqual(cw.data)
  })

  it('fills expanded corners transparently and preserves semi-transparent pixels', () => {
    const square = new Uint8ClampedArray([
      255, 0, 0, 255, 0, 255, 0, 128,
      0, 0, 255, 0, 255, 255, 255, 255,
    ])
    const out = rotateExpandPixels(square, 2, 2, { angle: 45 })
    expect([out.width, out.height]).toEqual([3, 3])
    expect(out.mappedPixels).toBe(5)
    expect(out.backgroundPixels).toBe(4)
    const pixels = Array.from({ length: 9 }, (_, i) => pixel(out.data, 3, i % 3, Math.floor(i / 3)))
    expect(pixels.filter((p) => p.every((v) => v === 0))).toHaveLength(4)
    expect(pixels).toContainEqual([0, 255, 0, 128])
    expect(pixels).toContainEqual([0, 0, 255, 0])
  })

  it('rejects invalid buffers and output exceeding the edge or pixel budget', () => {
    expect(() => rotateExpandPixels(new Uint8ClampedArray(3), 1, 1, { angle: 0 })).toThrowError(expect.objectContaining({ code: 'ROTATE-1001' }))
    const wide = new Uint8ClampedArray(MAX_ROTATE_EDGE * 4)
    expect(() => rotateExpandPixels(wide, MAX_ROTATE_EDGE, 1, { angle: 45 })).toThrowError(expect.objectContaining({ code: 'ROTATE-1004' }))
    expect(MAX_ROTATE_PIXELS).toBe(16_777_216)
  })

  it('normalizes finite angle config and warns on non-finite values', () => {
    expect(normalizeRotateExpandConfig({ angle: -45 })).toEqual({ config: { angle: -45 }, warnings: [] })
    expect(normalizeRotateExpandConfig({ angle: 'bad' }).warnings).toEqual([expect.objectContaining({ field: 'angle' })])
    expect(normalizeRotateExpandConfig([]).warnings).toEqual([expect.objectContaining({ field: 'config' })])
  })
})
