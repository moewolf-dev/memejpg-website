import { describe, expect, it } from 'vitest'

import { DEFAULT_SCALE_CONFIG, linePixelLength, MAX_SCALE_SEGMENTS, measureScale, normalizeScaleMeasureConfig, SCALE_ASSUMPTION } from './scale-measure'

describe('scale-measure config', () => {
  it('normalizes valid lines/units and rejects invalid calibration fields', () => {
    expect(normalizeScaleMeasureConfig({
      reference: { x1: 0, y1: 0, x2: 120, y2: 0 },
      unitLength: 120,
      unit: 'mm',
      segments: [{ x1: 0, y1: 0, x2: 60, y2: 80 }],
    })).toEqual({
      config: {
        reference: { x1: 0, y1: 0, x2: 120, y2: 0 },
        unitLength: 120,
        unit: 'mm',
        segments: [{ name: 'line-1', x1: 0, y1: 0, x2: 60, y2: 80 }],
      },
      warnings: [],
    })
    const invalid = normalizeScaleMeasureConfig({ reference: { x1: 0, y1: 0, x2: 1 }, unitLength: 0, unit: 'toolongunit', segments: [{ x1: 0, y1: 0, x2: 1, y2: 0 }, { x1: 'bad' }] })
    expect(invalid.warnings.map((warning) => warning.field)).toEqual(['reference', 'unitLength', 'unit', 'segments'])
    expect(invalid.config).toEqual({ ...DEFAULT_SCALE_CONFIG, unitLength: 0, unit: '', segments: [] })
    expect(normalizeScaleMeasureConfig({ segments: Array.from({ length: MAX_SCALE_SEGMENTS + 1 }, () => ({ x1: 0, y1: 0, x2: 1, y2: 0 })) }).warnings[0].field).toBe('segments')
  })
})

describe('measureScale', () => {
  const base = {
    reference: { x1: 30, y1: 30, x2: 150, y2: 30 },
    unitLength: 120,
    unit: 'mm',
    segments: [{ name: 'diag', x1: 30, y1: 150, x2: 110, y2: 210 }],
  }

  it('calibrates from the reference line and returns exact 3-4-5 measurement results', () => {
    const result = measureScale(base, 240, 240)
    expect(result).toMatchObject({
      tool: 'scale-measure',
      version: '1.0',
      width: 240,
      height: 240,
      unit: 'mm',
      unitLength: 120,
      unitsPerPixel: 1,
      reference: { x1: 30, y1: 30, x2: 150, y2: 30, pixelLength: 120 },
      measurementCount: 1,
      assumptions: SCALE_ASSUMPTION,
      deviceIndependent: true,
    })
    expect(result.measurements[0]).toEqual({
      name: 'diag',
      x1: 30,
      y1: 150,
      x2: 110,
      y2: 210,
      pixelLength: 100,
      length: 100,
    })
  })

  it('supports diagonal references and keeps values independent of image/display dimensions', () => {
    const config = {
      reference: { x1: 0, y1: 0, x2: 30, y2: 40 },
      unitLength: 250,
      unit: 'cm',
      segments: [{ name: 'wide', x1: 0, y1: 0, x2: 60, y2: 80 }],
    }
    const small = measureScale(config, 200, 200)
    const large = measureScale(config, 800, 1200)
    expect(small.measurements).toEqual(large.measurements)
    expect([small.unitsPerPixel, small.reference.pixelLength]).toEqual([large.unitsPerPixel, large.reference.pixelLength])
    expect(small).toMatchObject({
      unitsPerPixel: 5,
      reference: { pixelLength: 50 },
      measurements: [{ pixelLength: 100, length: 500 }],
    })
    expect(linePixelLength({ x1: 3, y1: 4, x2: 0, y2: 0 })).toBe(5)
  })

  it('rejects zero-length or invalid calibration and out-of-bounds lines', () => {
    expect(() => measureScale({ ...base, reference: { x1: 10, y1: 10, x2: 10, y2: 10 } }, 240, 240)).toThrow(/zero length/)
    expect(() => measureScale({ ...base, unitLength: 0 }, 240, 240)).toThrow(/reference length/)
    expect(() => measureScale({ ...base, unit: '' }, 240, 240)).toThrow(/reference length/)
    expect(() => measureScale({ ...base, segments: [] }, 240, 240)).toThrow(/measurement segment/)
    expect(() => measureScale({ ...base, segments: [{ name: 'zero', x1: 5, y1: 5, x2: 5, y2: 5 }] }, 240, 240)).toThrow(/zero length/)
    expect(() => measureScale({ ...base, reference: { x1: 0, y1: 0, x2: 241, y2: 0 } }, 240, 240)).toThrow(/outside image bounds/)
    expect(() => measureScale({ ...base, segments: [{ name: 'oob', x1: 0, y1: 0, x2: 0, y2: 241 }] }, 240, 240)).toThrow(/outside image bounds/)
    expect(() => measureScale(base, 0, 240)).toThrow(/dimensions/)
  })
})
