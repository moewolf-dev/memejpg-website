import { describe, expect, it } from 'vitest'

import { RandomSource } from '../random'
import { listLayouts } from './index'
import type { LayoutContext } from '../../types/layout'

/**
 * I-05: property tests for every layout.
 *
 * A visual baseline tells you a composition *looked* right once; these properties
 * hold for every count, ratio and seed we support, which is what catches the layout
 * that divides by a count of one or drops a slot at maximum.
 */

const RATIOS: Array<[number, number]> = [
  [1080, 1080],
  [1920, 1080],
  [1080, 1920],
]

function context(layout: { minCount: number; maxCount: number }, count: number, seed: number, width: number, height: number): LayoutContext {
  return {
    width,
    height,
    count: Math.max(layout.minCount, Math.min(layout.maxCount, count)),
    params: {},
    random: new RandomSource(seed),
    gap: 8,
    padding: 24,
  }
}

function signature(slots: Array<{ x: number; y: number; width: number; height: number }>): string {
  return slots.map((slot) => `${slot.x.toFixed(3)},${slot.y.toFixed(3)},${slot.width.toFixed(3)}`).join(';')
}

describe('layout properties (I-05)', () => {
  it.each(listLayouts())('$id keeps slots finite and inside the canvas', (layout) => {
    const counts = [layout.minCount, Math.round((layout.minCount + layout.maxCount) / 2), layout.maxCount]
    for (const [width, height] of RATIOS) {
      for (const count of counts) {
        for (const seed of [1, 7, 0xffffffff]) {
          const slots = layout.compute(context(layout, count, seed, width, height))
          expect(slots.length, `${layout.id} @${count} ${width}x${height}`).toBeGreaterThan(0)
          expect(slots.length).toBeLessThanOrEqual(count + 1)

          for (const slot of slots) {
            for (const value of [slot.x, slot.y, slot.width, slot.height, slot.rotation]) {
              expect(Number.isFinite(value), `${layout.id} produced a non-finite value`).toBe(true)
            }
            expect(slot.width, layout.id).toBeGreaterThan(0)
            expect(slot.height, layout.id).toBeGreaterThan(0)
            // Slots may poke out by design (rotation), but not by whole canvases.
            expect(slot.x, layout.id).toBeGreaterThan(-width * 0.5)
            expect(slot.y, layout.id).toBeGreaterThan(-height * 0.5)
            expect(slot.x + slot.width, layout.id).toBeLessThan(width * 1.5)
            expect(slot.y + slot.height, layout.id).toBeLessThan(height * 1.5)
          }
        }
      }
    }
  })

  it.each(listLayouts())('$id is deterministic for a fixed seed', (layout) => {
    const first = layout.compute(context(layout, layout.recommendedCount, 42, 1080, 1080))
    const second = layout.compute(context(layout, layout.recommendedCount, 42, 1080, 1080))
    expect(signature(second)).toBe(signature(first))
  })

  it.each(listLayouts())('$id only reacts to the seed when it says it does', (layout) => {
    const base = layout.compute(context(layout, layout.recommendedCount, 5, 1080, 1080))
    const other = layout.compute(context(layout, layout.recommendedCount, 6, 1080, 1080))
    if (layout.seedSensitive === true) {
      expect(signature(other), `${layout.id} should change with the seed`).not.toBe(signature(base))
    } else {
      expect(signature(other), `${layout.id} should ignore the seed`).toBe(signature(base))
    }
  })

  it.each(listLayouts())('$id survives a single slot', (layout) => {
    const slots = layout.compute({ ...context(layout, 1, 1, 1080, 1080), count: 1 })
    expect(slots.length).toBeGreaterThanOrEqual(1)
    for (const slot of slots) {
      expect(Number.isFinite(slot.x) && Number.isFinite(slot.y)).toBe(true)
    }
  })
})
