import { describe, expect, it } from 'vitest'

import { MAX_EDGE, MAX_PIXELS } from './limits'
import { CANVAS_LIMITS, checkCanvasLimits, productCapHeadroom } from './canvas-limits'

describe('checkCanvasLimits', () => {
  it('accepts a normal canvas in every engine', () => {
    for (const family of ['chromium', 'firefox', 'webkit'] as const) {
      expect(checkCanvasLimits(1080, 1080, family).ok, family).toBe(true)
    }
  })

  it('rejects an edge above the engine limit', () => {
    expect(checkCanvasLimits(20_000, 100, 'webkit')).toMatchObject({ ok: false, reason: 'edge' })
  })

  it('rejects an area above the engine limit even when the edge fits', () => {
    // 16000 x 16000 = 256M pixels: under WebKit's edge limit, over its area limit.
    expect(checkCanvasLimits(16_000, 16_000, 'webkit')).toMatchObject({ ok: false, reason: 'pixels' })
  })
})

describe('product ceiling safety (E-12)', () => {
  it('the 4096 px / 16.78 Mpx ceiling is inside every supported engine', () => {
    for (const family of ['chromium', 'firefox', 'webkit'] as const) {
      const check = checkCanvasLimits(MAX_EDGE, MAX_EDGE, family)
      expect(check.ok, `${family} rejected the product ceiling`).toBe(true)
    }
  })

  it('keeps at least 2x headroom on the pixel budget', () => {
    const headroom = productCapHeadroom(MAX_EDGE, MAX_PIXELS)
    expect(headroom).toBeGreaterThanOrEqual(2)
  })

  it('records a source for every engine', () => {
    for (const limit of Object.values(CANVAS_LIMITS)) {
      expect(limit.source.length).toBeGreaterThan(3)
      expect(limit.maxEdge).toBeGreaterThanOrEqual(MAX_EDGE)
      expect(limit.maxPixels).toBeGreaterThanOrEqual(MAX_PIXELS)
    }
  })
})
