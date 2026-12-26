import { describe, expect, it } from 'vitest'

import { centerSquareRect, normalizeSliceConfig, sliceRects } from './slice'

describe('nine-grid slice geometry', () => {
  it('centres a square for cover mode', () => {
    expect(centerSquareRect(100, 60)).toEqual({ x: 20, y: 0, width: 60, height: 60 })
    expect(centerSquareRect(60, 100)).toEqual({ x: 0, y: 20, width: 60, height: 60 })
    expect(centerSquareRect(50, 50)).toEqual({ x: 0, y: 0, width: 50, height: 50 })
  })

  it('splits into nine row-major tiles and covers every pixel', () => {
    const rects = sliceRects(90, 90)
    expect(rects).toHaveLength(9)
    expect(rects[0]).toEqual({ x: 0, y: 0, width: 30, height: 30 })
    expect(rects[4]).toEqual({ x: 30, y: 30, width: 30, height: 30 })
    expect(rects[8]).toEqual({ x: 60, y: 60, width: 30, height: 30 })

    const uneven = sliceRects(10, 10)
    expect(uneven).toHaveLength(9)
    expect(uneven.reduce((sum, rect) => sum + rect.width * rect.height, 0)).toBe(100)
    expect(uneven[8]).toEqual({ x: 6, y: 6, width: 4, height: 4 })
    expect(sliceRects(2, 2)).toEqual([])
  })

  it('normalizes fit and output format', () => {
    expect(normalizeSliceConfig(undefined)).toEqual({ config: { fit: 'cover', format: 'png' }, warnings: [] })
    expect(normalizeSliceConfig({ fit: 'contain', format: 'jpeg' })).toEqual({
      config: { fit: 'contain', format: 'jpeg' },
      warnings: [],
    })
    const bad = normalizeSliceConfig({ fit: 'stretch', format: 'gif' })
    expect(bad.config).toEqual({ fit: 'cover', format: 'png' })
    expect(bad.warnings).toHaveLength(2)
  })
})
