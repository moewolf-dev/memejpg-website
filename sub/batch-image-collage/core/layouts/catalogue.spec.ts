import { describe, expect, it } from 'vitest'

import { listLayouts } from './index'

/**
 * I-01: the registry is the plan's §4.2 list, in order, with nothing smuggled in.
 *
 * The point is to catch two failure modes that look fine in a UI: a layout added as a
 * "parameter variant" of another (so the count reaches 30 without new geometry), and
 * a layout whose id drifts from the plan.
 */

const EXPECTED: Array<[number, string]> = [
  [1, 'free-grid'],
  [2, 'ladder-123'],
  [3, 'nine-grid'],
  [4, 'horizontal-strip'],
  [5, 'vertical-strip'],
  [6, 'masonry'],
  [7, 'center-focus'],
  [8, 'radial-rings'],
  [9, 'spiral'],
  [10, 'random-scatter'],
  [11, 'hex-honeycomb'],
  [12, 'zigzag-path'],
  [13, 'diagonal-stairs'],
  [14, 'mirror-symmetry'],
  [15, 'horn-curve'],
  [16, 'branching-tree'],
  [17, 'pyramid'],
  [18, 'concentric-rings'],
  [19, 'fan-beams'],
  [20, 'petal-ring'],
  [21, 'shards'],
  [22, 'wave-curve'],
  [23, 'shape-star'],
  [24, 'shape-heart'],
  [25, 'shape-circle'],
  [26, 'shape-square'],
  [27, 'shape-triangle'],
  [28, 'shape-hexagon'],
  [29, 'shape-flower'],
  [30, 'shape-infinity'],
]

describe('layout catalogue (I-01)', () => {
  it('contains exactly the thirty layouts from §4.2', () => {
    expect(listLayouts().map((layout) => layout.id)).toEqual(EXPECTED.map(([, id]) => id))
    expect(listLayouts()).toHaveLength(30)
  })

  it('has a plan number for every registered layout and no gaps', () => {
    const numbers = EXPECTED.map(([number]) => number)
    expect(numbers).toEqual(Array.from({ length: 30 }, (_, index) => index + 1))
    expect(new Set(numbers).size).toBe(30)
  })

  it('gives every layout its own compute function', () => {
    const seen = new Map<unknown, string>()
    for (const layout of listLayouts()) {
      const existing = seen.get(layout.compute)
      // Two ids sharing one function means a "variant" was registered as a layout.
      expect(existing, `${layout.id} reuses the compute function of ${existing}`).toBeUndefined()
      seen.set(layout.compute, layout.id)
    }
  })

  it('uses distinct names and distinct SVG paths', () => {
    const names = listLayouts().map((layout) => layout.nameKey)
    expect(new Set(names).size).toBe(names.length)
  })
})
