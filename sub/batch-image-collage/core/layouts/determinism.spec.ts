import { describe, expect, it } from 'vitest'

import { createDefaultConfig, type CollageConfig } from '../../types/config'
import { decodeConfig, encodeConfig } from '../url-config'
import { RandomSource } from '../random'
import { getLayout, listLayouts } from './index'
import type { Slot } from '../../types/layout'

/**
 * K-37 determinism matrix.
 *
 * The promise (D-15 L1) is: the same seed plus the same configuration selects the
 * same slots and the same coordinates, on every run and in every browser. Cross
 * browser *pixels* are allowed to differ; the layout must not.
 */

const CANVASES = [
  { width: 1080, height: 1080 },
  { width: 1080, height: 1920 },
  { width: 1920, height: 1080 },
]

const SEEDS = [0, 1, 42, 0xdeadbeef]

function compute(config: CollageConfig, count: number): Slot[] {
  const layout = getLayout(config.layoutId)
  if (!layout) throw new Error(`unknown layout ${config.layoutId}`)
  return layout.compute({
    width: config.output.width,
    height: config.output.height,
    count,
    params: config.layoutParams,
    random: new RandomSource(config.seed),
    gap: config.style.gap,
    padding: config.style.padding,
  })
}

/** Rounded so floating point noise cannot make the matrix flaky. */
function signature(slots: Slot[]): string {
  return slots
    .map((slot) => [slot.x, slot.y, slot.width, slot.height, slot.rotation].map((value) => value.toFixed(4)).join(','))
    .join(';')
}

describe('determinism matrix (K-37)', () => {
  it.each(listLayouts())('$id is byte-identical across runs', (layout) => {
    for (const canvas of CANVASES) {
      for (const seed of SEEDS) {
        const config = createDefaultConfig({ layoutId: layout.id, output: canvas, seed })
        const first = signature(compute(config, 9))
        const second = signature(compute({ ...config }, 9))
        expect(second, `${layout.id} ${canvas.width}x${canvas.height} seed=${seed}`).toBe(first)
      }
    }
  })

  it.each(listLayouts())('$id survives a share-link round trip', (layout) => {
    const config = createDefaultConfig({
      layoutId: layout.id,
      output: { width: 1080, height: 1350 },
      seed: 0x9e3779b1,
      count: 6,
    })
    const encoded = encodeConfig(config)
    const decoded = decodeConfig(`?${encoded}`)

    expect(decoded.config.layoutId).toBe(layout.id)
    expect(decoded.config.seed).toBe(config.seed)
    expect(signature(compute(decoded.config, 6))).toBe(signature(compute(config, 6)))
  })

  it.each(listLayouts())('$id never emits non-finite or off-canvas slots', (layout) => {
    for (const canvas of CANVASES) {
      const config = createDefaultConfig({ layoutId: layout.id, output: canvas, seed: 7 })
      for (const slot of compute(config, 12)) {
        for (const value of [slot.x, slot.y, slot.width, slot.height, slot.rotation]) {
          expect(Number.isFinite(value), `${layout.id} produced ${value}`).toBe(true)
        }
        // Allow a small overshoot for rotated shapes, but nothing wild.
        expect(slot.x).toBeGreaterThanOrEqual(-canvas.width * 0.25)
        expect(slot.y).toBeGreaterThanOrEqual(-canvas.height * 0.25)
        expect(slot.x).toBeLessThanOrEqual(canvas.width)
        expect(slot.y).toBeLessThanOrEqual(canvas.height)
        expect(slot.width).toBeGreaterThan(0)
        expect(slot.height).toBeGreaterThan(0)
      }
    }
  })

  it('different seeds change at least one layout', () => {
    const signatures = new Set<string>()
    for (const seed of SEEDS) {
      signatures.add(signature(compute(createDefaultConfig({ layoutId: 'random-scatter', seed }), 9)))
    }
    expect(signatures.size).toBeGreaterThan(1)
  })
})
