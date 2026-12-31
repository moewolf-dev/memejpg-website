import { describe, expect, it } from 'vitest'

import {
  DEFAULT_STRAIGHTEN_CONFIG,
  STRAIGHTEN_SEMANTICS,
  defaultStraightenCorners,
  detectDocumentQuadPixels,
  normalizeStraightenConfig,
  parseStraightenConfig,
  straightenAutoSize,
  straightenPixels,
  validateStraightenQuad,
  type StraightenPoint,
} from './perspective-straighten'

const FULL = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
]

function image(width: number, height: number, fill: (x: number, y: number) => number[]): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) out.set(fill(x, y), (y * width + x) * 4)
  }
  return out
}

function insidePolygon(x: number, y: number, points: Array<{ x: number; y: number }>): boolean {
  let hit = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    if (((points[i].y > y) !== (points[j].y > y)) && (x < ((points[j].x - points[i].x) * (y - points[i].y)) / (points[j].y - points[i].y) + points[i].x)) hit = !hit
  }
  return hit
}

function documentImage(width: number, height: number, quad: StraightenPoint[]): Uint8ClampedArray {
  const pixels = quad.map((point) => ({ x: point.x * width, y: point.y * height }))
  return image(width, height, (x, y) => (insidePolygon(x + 0.5, y + 0.5, pixels) ? [30, 40, 50, 255] : [245, 245, 245, 255]))
}

describe('perspective-straighten core', () => {
  it('keeps identity corners pixel-exact while clearing hidden RGB at alpha=0', async () => {
    const pixels = new Uint8ClampedArray([
      10, 20, 30, 255, 250, 0, 250, 0,
      100, 150, 200, 153, 1, 2, 3, 255,
    ])
    const result = await straightenPixels(pixels, 2, 2, { corners: FULL, outputWidth: 0, outputHeight: 0 }, { yieldEvery: async () => {} })
    expect(result.width).toBe(2)
    expect(result.height).toBe(2)
    expect(result.autoDetected).toBe(false)
    expect(Array.from(result.data.subarray(0, 4))).toEqual([10, 20, 30, 255])
    expect(Array.from(result.data.subarray(4, 8))).toEqual([0, 0, 0, 0])
    expect(Array.from(result.data.subarray(8, 12))).toEqual([100, 150, 200, 153])
    expect(Array.from(result.data.subarray(12, 16))).toEqual([1, 2, 3, 255])
    expect(result.semantics).toBe(STRAIGHTEN_SEMANTICS)
  })

  it('performs a real inverse homography, not a simple bounding-box crop', async () => {
    const quad = [
      { x: 0.15, y: 0.05 },
      { x: 0.9, y: 0.2 },
      { x: 0.8, y: 0.95 },
      { x: 0.1, y: 0.8 },
    ]
    const pixels = documentImage(100, 80, quad)
    const auto = straightenAutoSize(quad, 100, 80)
    expect(auto.width).toBeGreaterThan(50)
    expect(auto.height).toBeGreaterThan(40)
    const result = await straightenPixels(pixels, 100, 80, { corners: quad, outputWidth: 20, outputHeight: 16 }, { yieldEvery: async () => {} })
    expect(result.width).toBe(20)
    expect(result.height).toBe(16)
    for (let y = 0; y < 16; y += 1) {
      for (let x = 0; x < 20; x += 1) {
        const at = (y * 20 + x) * 4
        expect(Array.from(result.data.subarray(at, at + 4))).toEqual([30, 40, 50, 255])
      }
    }
  })

  it('maps the output top-left and bottom-right to the source quad corners in the inverse direction', async () => {
    const quad = [
      { x: 0.2, y: 0.1 },
      { x: 0.8, y: 0.2 },
      { x: 0.7, y: 0.9 },
      { x: 0.1, y: 0.8 },
    ]
    const pixels = image(100, 100, (x, y) => [Math.round(x * 2.5), Math.round(y * 2.5), 0, 255])
    const result = await straightenPixels(pixels, 100, 100, { corners: quad, outputWidth: 10, outputHeight: 10 }, { yieldEvery: async () => {} })
    const topLeft = Array.from(result.data.subarray(0, 4))
    const bottomRightAt = (9 * 10 + 9) * 4
    const bottomRight = Array.from(result.data.subarray(bottomRightAt, bottomRightAt + 4))
    expect(Math.abs(topLeft[0] - 50)).toBeLessThanOrEqual(12)
    expect(Math.abs(topLeft[1] - 25)).toBeLessThanOrEqual(12)
    expect(Math.abs(bottomRight[0] - 175)).toBeLessThanOrEqual(12)
    expect(Math.abs(bottomRight[1] - 225)).toBeLessThanOrEqual(12)
    expect(bottomRight[0]).toBeGreaterThan(topLeft[0] + 100)
    expect(bottomRight[1]).toBeGreaterThan(topLeft[1] + 150)
  })

  it('auto-detects a tilted document border, reports it, and can warp from null corners', async () => {
    const quad = [
      { x: 0.15, y: 0.1 },
      { x: 0.86, y: 0.16 },
      { x: 0.82, y: 0.88 },
      { x: 0.1, y: 0.82 },
    ]
    const pixels = documentImage(120, 100, quad)
    const detection = detectDocumentQuadPixels(pixels, 120, 100)
    expect(detection).not.toBeNull()
    expect(detection?.method).toBe('largest-component-convex-quad')
    const detected = detection!.corners
    for (let i = 0; i < 4; i += 1) {
      expect(Math.abs(detected[i].x - quad[i].x)).toBeLessThan(0.08)
      expect(Math.abs(detected[i].y - quad[i].y)).toBeLessThan(0.08)
    }
    expect(() => validateStraightenQuad(detected)).not.toThrow()
    const result = await straightenPixels(pixels, 120, 100, { corners: null, outputWidth: 24, outputHeight: 20 }, { yieldEvery: async () => {} })
    expect(result.autoDetected).toBe(true)
    expect(result.corners).toHaveLength(4)
    expect(Array.from(result.data.subarray((10 * 24 + 12) * 4, (10 * 24 + 12) * 4 + 4))).toEqual([30, 40, 50, 255])
    expect(detectDocumentQuadPixels(image(64, 64, () => [255, 255, 255, 255]), 64, 64)).toBeNull()
    expect(detectDocumentQuadPixels(new Uint8ClampedArray(4), 1, 1)).toBeNull()
  })

  it('rejects degenerate, self-intersecting, reversed, concave, out-of-range quads and invalid config', async () => {
    const degenerate = [{ x: 0.1, y: 0.1 }, { x: 0.2, y: 0.1 }, { x: 0.3, y: 0.1 }, { x: 0.4, y: 0.1 }]
    const bowTie = [{ x: 0.1, y: 0.1 }, { x: 0.9, y: 0.9 }, { x: 0.9, y: 0.1 }, { x: 0.1, y: 0.9 }]
    const reversed = [...FULL].reverse()
    const concave = [{ x: 0.1, y: 0.1 }, { x: 0.9, y: 0.1 }, { x: 0.5, y: 0.5 }, { x: 0.1, y: 0.9 }]
    const outside = [{ x: -0.1, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }]
    for (const bad of [degenerate, bowTie, reversed, concave, outside]) {
      expect(() => validateStraightenQuad(bad)).toThrowError(expect.objectContaining({ code: expect.stringMatching(/STRAIGHTEN-10(01|05)/) }))
    }
    expect(() => parseStraightenConfig({ corners: bowTie })).toThrowError(expect.objectContaining({ code: 'STRAIGHTEN-1005' }))
    expect(() => parseStraightenConfig({ outputWidth: 5000 })).toThrowError(expect.objectContaining({ code: 'STRAIGHTEN-1001' }))
    const normalized = normalizeStraightenConfig({ corners: bowTie, outputWidth: -1 }, DEFAULT_STRAIGHTEN_CONFIG)
    expect(normalized.config).toEqual(DEFAULT_STRAIGHTEN_CONFIG)
    expect(normalized.warnings.length).toBe(2)
    const pixels = image(8, 8, () => [20, 30, 40, 255])
    await expect(straightenPixels(pixels, 8, 8, { corners: FULL, outputWidth: 5000, outputHeight: 0 })).rejects.toMatchObject({ code: 'STRAIGHTEN-1001' })
    await expect(straightenPixels(pixels, 8, 8, { corners: FULL, outputWidth: 4096, outputHeight: 4096 })).rejects.toMatchObject({ code: 'STRAIGHTEN-1004' })
  })

  it('rejects missing auto-detection, cancellation, invalid input and supports explicit output size', async () => {
    const pixels = documentImage(40, 30, defaultStraightenCorners())
    const result = await straightenPixels(pixels, 40, 30, { corners: defaultStraightenCorners(), outputWidth: 12, outputHeight: 9 }, { yieldEvery: async () => {} })
    expect(result.width).toBe(12)
    expect(result.height).toBe(9)
    expect(result.areaRatio).toBeGreaterThan(0.5)
    const flat = image(40, 30, () => [255, 255, 255, 255])
    await expect(straightenPixels(flat, 40, 30, { corners: null, outputWidth: 4, outputHeight: 4 })).rejects.toMatchObject({ code: 'STRAIGHTEN-1005' })
    await expect(straightenPixels(pixels, 40, 30, { corners: defaultStraightenCorners(), outputWidth: 10, outputHeight: 10 }, { shouldCancel: () => true, yieldEvery: async () => {} })).rejects.toMatchObject({ code: 'STRAIGHTEN-9001' })
    await expect(straightenPixels(new Uint8ClampedArray(4), 2, 2, null)).rejects.toMatchObject({ code: 'STRAIGHTEN-1001' })
  })
})
