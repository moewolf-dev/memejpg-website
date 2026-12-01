import { describe, expect, it } from 'vitest'

import { DEFAULT_SAFE_AREA, createDefaultConfig } from '../types/config'
import { innerBox, normalizeSafeArea, resolveLength, resolveSpacing } from './spacing'

const px = { gap: 8, gapUnit: 'px' as const, padding: 24, paddingUnit: 'px' as const, radius: 12, borderWidth: 0, borderColor: '#000000', shadow: false }

describe('resolveLength', () => {
  it('returns pixels unchanged', () => {
    expect(resolveLength(12, 'px', { width: 1000, height: 500 })).toBe(12)
  })

  it('resolves percentages against the shorter side', () => {
    expect(resolveLength(10, '%', { width: 1000, height: 500 })).toBe(50)
    expect(resolveLength(10, '%', { width: 500, height: 1000 })).toBe(50)
  })

  it('clamps percentages and ignores nonsense values', () => {
    expect(resolveLength(250, '%', { width: 1000, height: 1000 })).toBe(1000)
    expect(resolveLength(-5, '%', { width: 1000, height: 1000 })).toBe(0)
    expect(resolveLength(Number.NaN, 'px', { width: 1000, height: 1000 })).toBe(0)
  })

  it('rounds to whole pixels', () => {
    expect(resolveLength(3.7, 'px', { width: 100, height: 100 })).toBe(4)
    expect(resolveLength(33.33, '%', { width: 100, height: 100 })).toBe(33)
  })
})

describe('resolveSpacing', () => {
  it('resolves both gap and padding', () => {
    const style = { ...px, gap: 5, gapUnit: '%' as const, padding: 10, paddingUnit: '%' as const }
    expect(resolveSpacing(style, { width: 1000, height: 800 })).toEqual({
      gap: 40,
      padding: 80,
      safeArea: { ...DEFAULT_SAFE_AREA },
    })
  })

  it('is scale invariant for percentage spacing', () => {
    const style = { ...px, gap: 5, gapUnit: '%' as const, padding: 10, paddingUnit: '%' as const }
    const full = resolveSpacing(style, { width: 1080, height: 1080 })
    const preview = resolveSpacing(style, { width: 270, height: 270 })
    // Rounding to whole pixels at preview scale costs at most 2px when scaled back.
    expect(Math.abs(preview.gap * 4 - full.gap)).toBeLessThanOrEqual(2)
    expect(Math.abs(preview.padding * 4 - full.padding)).toBeLessThanOrEqual(2)
  })

  it('normalises the safe area', () => {
    const resolved = resolveSpacing(px, { width: 100, height: 100 }, { top: -3, right: 4.6, bottom: 0, left: 2 })
    expect(resolved.safeArea).toEqual({ top: 0, right: 5, bottom: 0, left: 2 })
  })
})

describe('normalizeSafeArea', () => {
  it('fills missing sides with zero', () => {
    expect(normalizeSafeArea({ top: 10 })).toEqual({ top: 10, right: 0, bottom: 0, left: 0 })
    expect(normalizeSafeArea(undefined)).toEqual({ ...DEFAULT_SAFE_AREA })
  })

  it('rejects non-numeric values', () => {
    expect(normalizeSafeArea({ top: Number.NaN as number, left: 'x' as unknown as number })).toEqual({
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    })
  })
})

describe('innerBox', () => {
  const config = createDefaultConfig()

  it('subtracts padding on every side', () => {
    const spacing = resolveSpacing({ ...config.style, gap: 0, padding: 24, paddingUnit: 'px' }, { width: 200, height: 100 })
    expect(innerBox({ width: 200, height: 100 }, spacing)).toEqual({ x: 24, y: 24, width: 152, height: 52 })
  })

  it('adds the safe area on top of padding', () => {
    const spacing = resolveSpacing(
      { ...config.style, gap: 0, padding: 10, paddingUnit: 'px' },
      { width: 200, height: 100 },
      { top: 5, right: 15, bottom: 0, left: 0 },
    )
    // left 10, right 10+15, top 10+5, bottom 10+0
    expect(innerBox({ width: 200, height: 100 }, spacing)).toEqual({ x: 10, y: 15, width: 165, height: 75 })
  })

  it('never returns a negative size even with absurd insets', () => {
    const spacing = resolveSpacing(
      { ...config.style, gap: 0, padding: 500, paddingUnit: 'px' },
      { width: 100, height: 100 },
      { top: 500, right: 500, bottom: 500, left: 500 },
    )
    const box = innerBox({ width: 100, height: 100 }, spacing)
    expect(box.width).toBeGreaterThanOrEqual(1)
    expect(box.height).toBeGreaterThanOrEqual(1)
  })
})

describe('layouts honour the safe area', () => {
  it('shrinks the content box', async () => {
    const { getLayout } = await import('./layouts')
    const { RandomSource } = await import('./random')
    const layout = getLayout('nine-grid')!
    const base = {
      width: 300,
      height: 300,
      count: 9,
      params: {},
      random: new RandomSource(1),
      gap: 0,
      padding: 10,
    }
    const without = layout.compute(base)
    const withSafe = layout.compute({ ...base, safeArea: { top: 20, right: 0, bottom: 0, left: 0 } })

    expect(without[0].x).toBe(10)
    expect(withSafe[0].y).toBe(30)
    expect(withSafe[0].width).toBe(without[0].width)
    expect(withSafe[0].height).toBeLessThan(without[0].height)
  })
})
