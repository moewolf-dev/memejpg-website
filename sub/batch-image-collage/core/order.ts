/**
 * Image ordering (C-05).
 *
 * `manual` preserves the order the user added files in; the other modes are
 * deterministic given the same inputs, and `random` is seeded so a batch stays
 * reproducible (D-15).
 */

import { RandomSource } from './random'

export type SortMode = 'manual' | 'name' | 'natural' | 'modified' | 'random'

export const SORT_MODES: SortMode[] = ['manual', 'name', 'natural', 'modified', 'random']

export interface SortableFile {
  name: string
  /** Milliseconds since epoch; used by the `modified` mode. */
  lastModified?: number
}

const collator = new Intl.Collator(undefined, { numeric: false, sensitivity: 'base' })
const naturalCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

/**
 * Returns a new array in the requested order. `manual` returns a copy, so callers
 * can always replace their state without aliasing.
 */
export function orderFiles<T extends SortableFile>(files: readonly T[], mode: SortMode, seed = 1): T[] {
  const copy = files.slice()

  switch (mode) {
    case 'manual':
      return copy

    case 'name':
      return copy.sort((a, b) => collator.compare(a.name, b.name))

    case 'natural':
      // "photo 2" before "photo 10".
      return copy.sort((a, b) => naturalCollator.compare(a.name, b.name))

    case 'modified':
      return copy.sort((a, b) => (a.lastModified ?? 0) - (b.lastModified ?? 0) || collator.compare(a.name, b.name))

    case 'random':
      return new RandomSource(seed).shuffle(copy)

    default:
      return copy
  }
}
