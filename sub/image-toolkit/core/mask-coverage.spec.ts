import { describe, expect, it } from 'vitest'

import { analyzeMaskCoverage } from './mask-coverage'

function rgba(alphas: number[]): Uint8ClampedArray {
  return new Uint8ClampedArray(alphas.flatMap((alpha, index) => [index % 251, 10, 20, alpha]))
}

describe('analyzeMaskCoverage', () => {
  it('counts exact transparent/semi/opaque pixels, ratios and nonzero bounding box on uneven edges', () => {
    const result = analyzeMaskCoverage(
      rgba([0, 0, 255, 128, 0, 255, 0, 0, 0, 128, 255, 0]),
      4,
      3,
    )
    expect(result).toMatchObject({
      width: 4,
      height: 3,
      totalPixels: 12,
      transparentPixels: 7,
      semiTransparentPixels: 2,
      opaquePixels: 3,
      nonzeroAlphaPixels: 5,
      boundingBox: { x: 1, y: 0, width: 3, height: 3 },
    })
    expect(result.transparentRatio).toBeCloseTo(7 / 12)
    expect(result.semiTransparentRatio).toBeCloseTo(2 / 12)
    expect(result.opaqueRatio).toBeCloseTo(3 / 12)
    expect(result.nonzeroRatio).toBeCloseTo(5 / 12)
  })

  it('returns an empty bounding box for fully transparent images and all-opaque for alpha 255 (including no-alpha decodes)', () => {
    const clear = analyzeMaskCoverage(rgba([0, 0, 0, 0]), 2, 2)
    expect(clear).toMatchObject({
      totalPixels: 4,
      transparentPixels: 4,
      semiTransparentPixels: 0,
      opaquePixels: 0,
      nonzeroAlphaPixels: 0,
      boundingBox: null,
    })
    expect(clear.transparentRatio).toBe(1)
    const opaque = analyzeMaskCoverage(rgba([255, 255]), 2, 1)
    expect(opaque).toMatchObject({
      totalPixels: 2,
      transparentPixels: 0,
      semiTransparentPixels: 0,
      opaquePixels: 2,
      nonzeroAlphaPixels: 2,
      nonzeroRatio: 1,
      boundingBox: { x: 0, y: 0, width: 2, height: 1 },
    })
    const singleEdge = analyzeMaskCoverage(rgba([0, 0, 0, 0, 1, 0, 0, 0, 0]), 3, 3)
    expect(singleEdge).toMatchObject({ semiTransparentPixels: 1, opaquePixels: 0, boundingBox: { x: 1, y: 1, width: 1, height: 1 } })
    const corner = analyzeMaskCoverage(rgba([0, 0, 0, 0, 0, 0, 0, 0, 64]), 3, 3)
    expect(corner.boundingBox).toEqual({ x: 2, y: 2, width: 1, height: 1 })
  })

  it('rejects malformed pixel buffers', () => {
    expect(() => analyzeMaskCoverage(new Uint8ClampedArray(3), 1, 1)).toThrowError(expect.objectContaining({ code: 'MASK-1001' }))
    expect(() => analyzeMaskCoverage(rgba([255]), 0, 1)).toThrowError(expect.objectContaining({ code: 'MASK-1001' }))
  })
})
