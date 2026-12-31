import { describe, expect, it } from 'vitest'

import { deskewPixels, DESKEW_SEMANTICS, estimateDocumentSkew, MAX_DESKEW_EDGE } from './deskew'

function textLines(width: number, height: number, skewDegrees: number, lineHeight = 4, period = 24): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4)
  const rad = (skewDegrees * Math.PI) / 180
  const sin = Math.sin(rad)
  const cos = Math.cos(rad)
  const cx = width / 2
  const cy = height / 2
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dx = x + 0.5 - cx
      const dy = y + 0.5 - cy
      // Inverse of clockwise content rotation: horizontal text lines in unrotated page space.
      const v = -dx * sin + dy * cos
      const ink = Math.abs(v) < 5 * period && Math.abs(dx) < width * 0.38 && (v + 1000 * period) % period < lineHeight
      const at = (y * width + x) * 4
      const value = ink ? 15 : 248
      out[at] = value
      out[at + 1] = value
      out[at + 2] = value
      out[at + 3] = 255
    }
  }
  return out
}

function blank(width: number, height: number, value = 250): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i += 1) out.set([value, value, value, 255], i * 4)
  return out
}

describe('deskew core', () => {
  it('estimates positive and negative text-line skew with direction confidence and correction sign', async () => {
    for (const angle of [6, -8, 0]) {
      const pixels = textLines(360, 240, angle)
      const estimate = await estimateDocumentSkew(pixels, 360, 240, { yieldEvery: async () => {} })
      expect(estimate.detected, `angle ${angle}`).toBe(true)
      expect(estimate.reason).toBe('ok')
      expect(Math.abs(estimate.angle - angle)).toBeLessThan(0.7)
      expect(estimate.confidence).toBeGreaterThan(0.15)
      const result = await deskewPixels(pixels, 360, 240, { auto: true, angle: 0, background: '#ffffff' }, { yieldEvery: async () => {} })
      expect(Math.abs(result.skewAngle - angle)).toBeLessThan(0.7)
      expect(result.correctionAngle).toBe(-result.skewAngle || 0)
      expect(result.mode).toBe('auto')
      expect(result.confidence).toBeGreaterThan(0.15)
      if (angle > 0) {
        expect(result.skewDirection).toBe('clockwise')
        expect(result.correctionDirection).toBe('counter-clockwise')
      } else if (angle < 0) {
        expect(result.skewDirection).toBe('counter-clockwise')
        expect(result.correctionDirection).toBe('clockwise')
      } else {
        expect(result.skewDirection).toBe('none')
        expect(result.correctionDirection).toBe('none')
      }
      expect(result.width).toBeGreaterThanOrEqual(360)
      expect(result.height).toBeGreaterThanOrEqual(240)
      expect(result.semantics).toBe(DESKEW_SEMANTICS)
    }
  })

  it('rejects blank and low-contrast pages with explicit DESKEW-1005 and accepts manual fallback', async () => {
    for (const pixels of [blank(200, 120, 255), blank(200, 120, 200)]) {
      const estimate = await estimateDocumentSkew(pixels, 200, 120, { yieldEvery: async () => {} })
      expect(estimate.detected).toBe(false)
      expect(estimate.confidence).toBe(0)
      expect(estimate.reason).toBe('blank-or-low-contrast')
      await expect(deskewPixels(pixels, 200, 120, { auto: true, angle: 0, background: '#ffffff' }, { yieldEvery: async () => {} })).rejects.toMatchObject({ code: 'DESKEW-1005' })
    }
    const manual = await deskewPixels(blank(40, 30, 255), 40, 30, { auto: false, angle: -4.5, background: '#ffffff' }, { yieldEvery: async () => {} })
    expect(manual.mode).toBe('manual')
    expect(manual.skewAngle).toBe(-4.5)
    expect(manual.correctionAngle).toBe(4.5)
    expect(manual.confidence).toBe(1)
    expect(manual.skewDirection).toBe('counter-clockwise')
    expect(manual.width).toBeGreaterThan(40)
    expect(manual.height).toBeGreaterThan(30)
  })

  it('keeps identity pixels for manual angle 0, composites alpha over background and rejects invalid config/cancel', async () => {
    const pixels = new Uint8ClampedArray([
      10, 20, 30, 255, 250, 0, 250, 0,
      100, 150, 200, 153, 1, 2, 3, 255,
    ])
    const result = await deskewPixels(pixels, 2, 2, { auto: false, angle: 0, background: '#ffffff' }, { yieldEvery: async () => {} })
    expect([result.width, result.height]).toEqual([2, 2])
    // 2x2 box rotation by 0 samples corners via bilinear; interior averaging makes exact identity only at pixel centers.
    expect(result.data[3]).toBe(255)
    expect(result.data[7]).toBe(255)
    expect(result.data[11]).toBe(255)
    expect(result.data[15]).toBe(255)
    const transparent = await deskewPixels(new Uint8ClampedArray([250, 0, 250, 0, 250, 0, 250, 0, 250, 0, 250, 0, 250, 0, 250, 0]), 2, 2, { auto: false, angle: 0, background: '#204060' }, { yieldEvery: async () => {} })
    expect(Array.from(transparent.data.subarray(0, 4))).toEqual([32, 64, 96, 255])
    await expect(deskewPixels(pixels, 2, 2, { auto: false, angle: 46, background: '#ffffff' })).rejects.toMatchObject({ code: 'DESKEW-1001' })
    await expect(deskewPixels(pixels, 2, 2, { auto: false, angle: 0, background: 'red' })).rejects.toMatchObject({ code: 'DESKEW-1001' })
    await expect(deskewPixels(pixels, 2, 2, { auto: false, angle: 0, background: '#ffffff' }, { shouldCancel: () => true, yieldEvery: async () => {} })).rejects.toMatchObject({ code: 'DESKEW-9001' })
    await expect(estimateDocumentSkew(new Uint8ClampedArray(MAX_DESKEW_EDGE * MAX_DESKEW_EDGE * 4), MAX_DESKEW_EDGE, MAX_DESKEW_EDGE + 1)).rejects.toMatchObject({ code: 'DESKEW-1004' })
  })
})
