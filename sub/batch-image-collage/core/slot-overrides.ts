/**
 * Per-slot image overrides (product enhancement: replace one slot).
 *
 * The planner decides which image lands in which slot; a user who dislikes one
 * placement should not have to re-run the whole composition. An override pins one slot
 * to one candidate and leaves every other decision alone.
 *
 * Overrides are keyed by slot index and reference a candidate id. Unknown ids are
 * ignored rather than crashing: candidates can be removed after an override is set.
 */

import type { PlannedInput } from './input-plan'

export type SlotOverrides = Record<number, string>

export function applySlotOverrides(
  entries: PlannedInput[],
  overrides: SlotOverrides | undefined,
  availableIds: ReadonlySet<string>,
): PlannedInput[] {
  if (!overrides || Object.keys(overrides).length === 0) return entries

  return entries.map((entry) => {
    const requested = overrides[entry.slotIndex]
    if (!requested || !availableIds.has(requested)) return entry
    return { ...entry, candidateId: requested }
  })
}

/** Drops overrides whose candidate no longer exists. */
export function pruneOverrides(overrides: SlotOverrides, availableIds: ReadonlySet<string>): SlotOverrides {
  const next: SlotOverrides = {}
  for (const [slot, id] of Object.entries(overrides)) {
    if (availableIds.has(id)) next[Number(slot)] = id
  }
  return next
}
