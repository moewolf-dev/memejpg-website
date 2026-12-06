import { describe, expect, it } from 'vitest'

import { applySlotOverrides, pruneOverrides } from './slot-overrides'
import type { PlannedInput } from './input-plan'

const entries: PlannedInput[] = [
  { slotIndex: 0, candidateId: 'a', targetWidth: 100, targetHeight: 100, downgraded: false },
  { slotIndex: 1, candidateId: 'b', targetWidth: 100, targetHeight: 100, downgraded: false },
  { slotIndex: 2, candidateId: 'c', targetWidth: 100, targetHeight: 100, downgraded: false },
]

describe('slot overrides', () => {
  it('replaces only the pinned slot', () => {
    const result = applySlotOverrides(entries, { 1: 'a' }, new Set(['a', 'b', 'c']))
    expect(result.map((entry) => entry.candidateId)).toEqual(['a', 'a', 'c'])
    // Sizes and flags come from the original plan.
    expect(result[1].targetWidth).toBe(100)
  })

  it('leaves everything alone without overrides', () => {
    expect(applySlotOverrides(entries, {}, new Set(['a']))).toEqual(entries)
    expect(applySlotOverrides(entries, undefined, new Set(['a']))).toEqual(entries)
  })

  it('ignores an override pointing at a removed candidate', () => {
    const result = applySlotOverrides(entries, { 0: 'gone' }, new Set(['a', 'b', 'c']))
    expect(result.map((entry) => entry.candidateId)).toEqual(['a', 'b', 'c'])
  })

  it('does not mutate the input entries', () => {
    applySlotOverrides(entries, { 0: 'b' }, new Set(['a', 'b', 'c']))
    expect(entries[0].candidateId).toBe('a')
  })

  it('prunes overrides for candidates that no longer exist', () => {
    expect(pruneOverrides({ 0: 'a', 1: 'gone' }, new Set(['a']))).toEqual({ 0: 'a' })
  })
})
