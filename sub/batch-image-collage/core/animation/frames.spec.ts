import { describe, expect, it } from 'vitest'

import { frameSeed, resolveMotion, slideCandidates } from './frames'

describe('frame motion (H-03)', () => {
  it('slides candidates by one slot per frame', () => {
    const base = ['a', 'b', 'c']
    expect(slideCandidates(base, 0)).toEqual(['a', 'b', 'c'])
    expect(slideCandidates(base, 1)).toEqual(['b', 'c', 'a'])
    expect(slideCandidates(base, 2)).toEqual(['c', 'a', 'b'])
    expect(slideCandidates(base, 3)).toEqual(['a', 'b', 'c'])
  })

  it('keeps the original untouched and handles tiny inputs', () => {
    const base = ['only']
    expect(slideCandidates(base, 5)).toEqual(['only'])
    expect(slideCandidates([], 2)).toEqual([])
    expect(slideCandidates(['a', 'b'], 1)).toEqual(['b', 'a'])
  })

  it('degrades reshuffle to slide for layouts that ignore the seed', () => {
    expect(resolveMotion('reshuffle', true)).toEqual({ mode: 'reshuffle', degraded: false })
    expect(resolveMotion('reshuffle', false)).toEqual({ mode: 'slide', degraded: true })
    expect(resolveMotion('slide', true)).toEqual({ mode: 'slide', degraded: false })
  })

  it('gives frame 0 the base seed and later frames distinct seeds', () => {
    const base = 12345
    expect(frameSeed(base, 0)).toBe(base)
    const seeds = [1, 2, 3, 4].map((index) => frameSeed(base, index))
    expect(new Set(seeds).size).toBe(4)
    for (const seed of seeds) {
      expect(seed).toBeGreaterThanOrEqual(0)
      expect(seed).toBeLessThanOrEqual(0xffffffff)
    }
  })
})
