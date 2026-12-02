import { describe, expect, it } from 'vitest'

import { RandomSource } from '../random'
import { listLayouts } from './index'
import type { LayoutContext } from '../../types/layout'

/**
 * L-19: layout computation is not allowed to become the bottleneck.
 *
 * Measured at 200 slots (far beyond the UI's 30) on a 4096px canvas, because the
 * cost is what matters if someone raises the limit later. The budget is 50ms per
 * layout; the real numbers are one to two orders of magnitude below that, so this
 * is a tripwire against an accidental O(n²), not a benchmark.
 */

const COUNT = 200
const CANVAS = { width: 4096, height: 4096 }
const BUDGET_MS = 50

function context(seed: number): LayoutContext {
  return {
    width: CANVAS.width,
    height: CANVAS.height,
    count: COUNT,
    params: {},
    random: new RandomSource(seed),
    gap: 8,
    padding: 24,
  }
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

describe('layout performance (L-19)', () => {
  it.each(listLayouts())('$id computes 200 slots within budget', (layout) => {
    // Warm up so the measurement is not dominated by the first-call JIT.
    layout.compute(context(1))

    const samples: number[] = []
    for (let run = 0; run < 5; run += 1) {
      const started = performance.now()
      const slots = layout.compute(context(run + 1))
      samples.push(performance.now() - started)
      expect(slots.length).toBeGreaterThan(0)
    }

    const time = median(samples)
    expect(time, `${layout.id} took ${time.toFixed(2)}ms for ${COUNT} slots`).toBeLessThan(BUDGET_MS)
  })

  it('keeps the whole registry under a quarter of a second', () => {
    const started = performance.now()
    for (const layout of listLayouts()) layout.compute(context(7))
    const total = performance.now() - started
    // Computing every layout once must stay comfortably inside one frame budget
    // per layout even when the user scrolls the picker.
    expect(total).toBeLessThan(250)
  })
})
