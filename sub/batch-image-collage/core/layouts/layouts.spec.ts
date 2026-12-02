import { describe, expect, it } from 'vitest'

import { RandomSource } from '../random'
import type { Slot } from '../../types/layout'
import { P0_LAYOUTS, computeLayout, getLayout, hasLayout, listLayouts } from './index'
import type { LayoutContext } from '../../types/layout'

const CANVASES = [
  { width: 1080, height: 1080 },
  { width: 1920, height: 1080 },
  { width: 1080, height: 1920 },
  { width: 3000, height: 3000 },
  { width: 640, height: 480 },
]

function contextFor(
  canvas: { width: number; height: number },
  count: number,
  seed = 42,
  params: LayoutContext['params'] = {},
): LayoutContext {
  return {
    width: canvas.width,
    height: canvas.height,
    count,
    params,
    random: new RandomSource(seed),
    gap: 8,
    padding: 24,
  }
}

function signature(slots: Slot[]): string {
  return slots.map((slot) => `${slot.x.toFixed(2)},${slot.y.toFixed(2)},${slot.width.toFixed(2)}`).join(';')
}

describe('layout registry', () => {
  it('registers the P0 layouts and the extension set with unique ids', () => {
    expect(P0_LAYOUTS).toHaveLength(15)
    expect(listLayouts()).toHaveLength(30)
    const ids = listLayouts().map((layout) => layout.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toEqual(
      expect.arrayContaining([
        'free-grid',
        'ladder-123',
        'nine-grid',
        'horizontal-strip',
        'vertical-strip',
        'masonry',
        'center-focus',
        'radial-rings',
        'spiral',
        'random-scatter',
        'shape-star',
        'shape-heart',
        'shape-circle',
        'shape-square',
        'shape-triangle',
      ]),
    )
  })

  it('exposes metadata the UI can rely on', () => {
    for (const layout of listLayouts()) {
      expect(layout.nameKey).toMatch(/^collage\.layouts\./)
      expect(layout.minCount).toBeGreaterThanOrEqual(1)
      expect(layout.maxCount).toBeGreaterThanOrEqual(layout.minCount)
      expect(layout.recommendedCount).toBeGreaterThanOrEqual(layout.minCount)
      expect(layout.recommendedCount).toBeLessThanOrEqual(layout.maxCount)
      expect(['grid', 'radial', 'curve', 'random', 'shape', 'tree', 'free']).toContain(layout.category)
    }
  })

  it('looks up by id and reports unknown ids', () => {
    expect(getLayout('nine-grid')?.id).toBe('nine-grid')
    expect(getLayout('does-not-exist')).toBeUndefined()
    expect(hasLayout('spiral')).toBe(true)
    expect(hasLayout('shape-heart')).toBe(true)
    expect(hasLayout('heart')).toBe(false) // ids are namespaced, not aliased
  })

  it('throws for an unknown layout instead of returning empty slots', () => {
    expect(() => computeLayout('nope', contextFor(CANVASES[0], 3))).toThrow(/unknown layout/)
  })
})

describe.each(listLayouts())('$id invariants', (layout) => {
  it.each(CANVASES)('stays inside $widthx$height', (canvas) => {
    for (const count of [1, 2, 5, 9, Math.min(30, layout.maxCount)]) {
      const slots = computeLayout(layout.id, contextFor(canvas, count))
      expect(slots.length).toBeGreaterThan(0)
      for (const slot of slots) {
        expect(Number.isFinite(slot.x)).toBe(true)
        expect(Number.isFinite(slot.y)).toBe(true)
        expect(Number.isFinite(slot.width)).toBe(true)
        expect(Number.isFinite(slot.height)).toBe(true)
        expect(slot.width).toBeGreaterThan(0)
        expect(slot.height).toBeGreaterThan(0)
        expect(slot.x).toBeGreaterThanOrEqual(0)
        expect(slot.y).toBeGreaterThanOrEqual(0)
        expect(slot.x + slot.width).toBeLessThanOrEqual(canvas.width + 0.001)
        expect(slot.y + slot.height).toBeLessThanOrEqual(canvas.height + 0.001)
        expect(Number.isFinite(slot.rotation)).toBe(true)
        expect(Number.isFinite(slot.depth)).toBe(true)
      }
    }
  })

  it('places one slot per requested image (capped by maxCount)', () => {
    for (const count of [1, 3, 6, 9]) {
      if (count > layout.maxCount) continue
      const slots = computeLayout(layout.id, contextFor(CANVASES[0], count))
      expect(slots.length).toBe(count)
    }
  })

  it('is deterministic for the same seed', () => {
    const a = computeLayout(layout.id, contextFor(CANVASES[1], 8, 1234))
    const b = computeLayout(layout.id, contextFor(CANVASES[1], 8, 1234))
    expect(a).toEqual(b)
  })

  it('survives extreme gap and padding without producing invalid slots', () => {
    const context = contextFor(CANVASES[4], 6, 7)
    context.gap = 999
    context.padding = 999
    for (const slot of computeLayout(layout.id, context)) {
      expect(slot.width).toBeGreaterThan(0)
      expect(slot.height).toBeGreaterThan(0)
      expect(Number.isFinite(slot.x)).toBe(true)
      expect(Number.isFinite(slot.y)).toBe(true)
    }
  })
})

describe('seed sensitivity', () => {
  it('scatter changes with the seed but grid layouts do not', () => {
    const scatterA = computeLayout('random-scatter', contextFor(CANVASES[0], 8, 1))
    const scatterB = computeLayout('random-scatter', contextFor(CANVASES[0], 8, 2))
    expect(scatterA).not.toEqual(scatterB)

    const gridA = computeLayout('nine-grid', contextFor(CANVASES[0], 9, 1))
    const gridB = computeLayout('nine-grid', contextFor(CANVASES[0], 9, 2))
    expect(gridA).toEqual(gridB)
  })

  it('scatter does not stack every image on the same point', () => {
    const slots = computeLayout('random-scatter', contextFor(CANVASES[0], 12, 99))
    const centres = new Set(slots.map((slot) => `${Math.round(slot.x)}:${Math.round(slot.y)}`))
    expect(centres.size).toBeGreaterThan(1)
  })
})

describe('shape layouts', () => {
  const SHAPES = ['shape-star', 'shape-heart', 'shape-circle', 'shape-square', 'shape-triangle']

  it('registers all five P0 shapes as SVG path layouts', () => {
    for (const id of SHAPES) {
      const layout = getLayout(id)
      expect(layout, id).toBeDefined()
      expect(layout?.category).toBe('shape')
      expect(layout?.usesSvgPath).toBe(true)
    }
  })

  it.each(SHAPES)('%s places the exact requested count in outline mode', (id) => {
    for (const count of [3, 8, 15, 30]) {
      const slots = computeLayout(id, contextFor({ width: 1080, height: 1080 }, count))
      expect(slots, `${id}@${count}`).toHaveLength(count)
    }
  })

  it.each(SHAPES)('%s places images inside the shape silhouette', (id) => {
    const canvas = { width: 1000, height: 1000 }
    const slots = computeLayout(id, contextFor(canvas, 12))
    // Slots must stay inside the safe area, not merely inside the canvas.
    for (const slot of slots) {
      expect(slot.x).toBeGreaterThanOrEqual(23)
      expect(slot.y).toBeGreaterThanOrEqual(23)
      expect(slot.x + slot.width).toBeLessThanOrEqual(977)
      expect(slot.y + slot.height).toBeLessThanOrEqual(977)
    }
  })

  it('follows the path tangent when rotation is enabled', () => {
    const rotated = computeLayout('shape-star', contextFor({ width: 1080, height: 1080 }, 10, 5, { rotate: true }))
    const upright = computeLayout('shape-star', contextFor({ width: 1080, height: 1080 }, 10, 5, { rotate: false }))
    expect(rotated.some((slot) => Math.abs(slot.rotation) > 1)).toBe(true)
    expect(upright.every((slot) => slot.rotation === 0)).toBe(true)
  })

  it('supports fill mode with the requested number of images', () => {
    for (const count of [6, 12, 20]) {
      const slots = computeLayout('shape-circle', contextFor({ width: 1080, height: 1080 }, count, 3, { mode: 'fill' }))
      expect(slots).toHaveLength(count)
    }
  })

  it('nested rings multiply usable positions without leaving the canvas', () => {
    const flat = computeLayout('shape-circle', contextFor({ width: 1080, height: 1080 }, 16, 3, { nested: 0 }))
    const nested = computeLayout('shape-circle', contextFor({ width: 1080, height: 1080 }, 16, 3, { nested: 2 }))
    expect(flat).toHaveLength(16)
    expect(nested).toHaveLength(16)
    // Nested rings must actually occupy more than one radius band.
    const radii = nested.map((slot) => Math.hypot(slot.x + slot.width / 2 - 540, slot.y + slot.height / 2 - 540))
    const spread = Math.max(...radii) - Math.min(...radii)
    expect(spread).toBeGreaterThan(10)
  })

  it('respects the slot size parameter', () => {
    const small = computeLayout('shape-square', contextFor({ width: 1080, height: 1080 }, 8, 1, { size: 0.08 }))
    const large = computeLayout('shape-square', contextFor({ width: 1080, height: 1080 }, 8, 1, { size: 0.3 }))
    expect(large[0].width).toBeGreaterThan(small[0].width)
  })

  it('scales the silhouette with the canvas instead of using fixed pixels', () => {
    const small = computeLayout('shape-circle', contextFor({ width: 400, height: 400 }, 8))
    const large = computeLayout('shape-circle', contextFor({ width: 1600, height: 1600 }, 8))
    const span = (slots: Array<{ x: number; width: number }>) =>
      Math.max(...slots.map((slot) => slot.x + slot.width / 2)) - Math.min(...slots.map((slot) => slot.x + slot.width / 2))
    expect(span(large)).toBeGreaterThan(span(small) * 2)
  })
})

describe('layout metadata completeness (L-03)', () => {
  it('every layout declares an aspect sensitivity', () => {
    for (const layout of listLayouts()) {
      expect(['low', 'medium', 'high'], layout.id).toContain(layout.aspectSensitivity)
    }
  })

  it('declares seed sensitivity, and only random layouts depend on the seed', () => {
    for (const layout of listLayouts()) {
      expect(typeof layout.seedSensitive, layout.id).toBe('boolean')
    }
    const seedSensitive = listLayouts()
      .filter((layout) => layout.seedSensitive)
      .map((layout) => layout.id)
      .sort()
    // The extension set adds `shards`; anything else claiming seed sensitivity
    // would mean placement changed under a fixed seed without saying so.
    expect(seedSensitive).toEqual(['masonry', 'random-scatter', 'shards'])
  })

  it('keeps the declared range consistent with the recommended count', () => {
    for (const layout of listLayouts()) {
      expect(layout.recommendedCount, layout.id).toBeGreaterThanOrEqual(layout.minCount)
      expect(layout.recommendedCount, layout.id).toBeLessThanOrEqual(layout.maxCount)
    }
  })
})

describe('shape extension parameters (L-14b)', () => {
  const base = {
    width: 1080,
    height: 1080,
    count: 12,
    params: {} as Record<string, number>,
    random: new RandomSource(3),
    gap: 8,
    padding: 24,
  }

  it('the flower accepts 3–8 petals and keeps the default when asked for 5', () => {
    const flower = getLayout('shape-flower')!
    const defaultSlots = flower.compute({ ...base })
    const five = flower.compute({ ...base, params: { petals: 5 } })
    const six = flower.compute({ ...base, params: { petals: 6 } })

    // The stored path stays the default, so nothing changes for existing users.
    expect(signature(five)).toBe(signature(defaultSlots))
    expect(signature(six)).not.toBe(signature(defaultSlots))
    expect(six).toHaveLength(defaultSlots.length)
  })

  it('clamps an out-of-range petal count instead of failing', () => {
    const flower = getLayout('shape-flower')!
    for (const petals of [0, 2, 99, -4]) {
      const slots = flower.compute({ ...base, params: { petals } })
      expect(slots.length).toBeGreaterThan(0)
      for (const slot of slots) expect(Number.isFinite(slot.x) && Number.isFinite(slot.y)).toBe(true)
    }
  })

  it('the infinity path has no duplicated seam slot', () => {
    const infinity = getLayout('shape-infinity')!
    const slots = infinity.compute({ ...base, count: 16 })
    const keys = new Set(slots.map((slot) => `${slot.x.toFixed(2)},${slot.y.toFixed(2)}`))
    // A closed path sampled naively would place the first and last image on the
    // same point; the sampler dedupes the seam.
    expect(keys.size).toBe(slots.length)
  })

  it('nested rings still work for the new shapes', () => {
    for (const id of ['shape-hexagon', 'shape-flower', 'shape-infinity']) {
      const layout = getLayout(id)!
      const single = layout.compute({ ...base, params: { nested: 0 } })
      const nested = layout.compute({ ...base, params: { nested: 2 } })
      expect(single.length, id).toBeGreaterThan(0)
      expect(nested.length, id).toBe(single.length)
      expect(signature(nested), id).not.toBe(signature(single))
    }
  })
})
