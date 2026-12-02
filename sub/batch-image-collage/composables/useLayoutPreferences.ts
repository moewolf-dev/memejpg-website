/**
 * Layout search and pins (I-03).
 *
 * Kept out of the workbench: this is a UI preference, not part of the collage
 * configuration, so it must never end up in a share link or the automation contract.
 * Storage is injected so the behaviour is testable without a browser.
 */

import { ref, type Ref } from 'vue'

const STORAGE_KEY = 'memejpg-collage.layout-favorites'

export interface LayoutPreferences {
  favorites: Ref<string[]>
  search: Ref<string>
  isFavorite: (id: string) => boolean
  toggleFavorite: (id: string) => void
  /** Favourites first, then the original registry order. */
  rank: <T extends { value: string }>(items: T[]) => T[]
  /** Case-insensitive match on the localised label. */
  matches: (id: string, label: string, query: string) => boolean
}

function readFavorites(storage: Storage | null): string[] {
  if (!storage) return []
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === 'string') : []
  } catch {
    // A corrupt entry must not break the picker.
    return []
  }
}

function writeFavorites(storage: Storage | null, values: string[]): void {
  if (!storage) return
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(values))
  } catch {
    // Private mode can reject writes; the in-memory list still works.
  }
}

export function safeStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

export function useLayoutPreferences(storage: Storage | null = safeStorage()): LayoutPreferences {
  const favorites = ref<string[]>(readFavorites(storage))
  const search = ref('')

  const isFavorite = (id: string) => favorites.value.includes(id)

  function toggleFavorite(id: string): void {
    favorites.value = isFavorite(id) ? favorites.value.filter((value) => value !== id) : [...favorites.value, id]
    writeFavorites(storage, favorites.value)
  }

  function rank<T extends { value: string }>(items: T[]): T[] {
    if (favorites.value.length === 0) return items
    const pinned: T[] = []
    const rest: T[] = []
    for (const item of items) (isFavorite(item.value) ? pinned : rest).push(item)
    return [...pinned, ...rest]
  }

  function matches(_id: string, label: string, query: string): boolean {
    const needle = query.trim().toLowerCase()
    if (needle === '') return true
    return label.toLowerCase().includes(needle)
  }

  return { favorites, search, isFavorite, toggleFavorite, rank, matches }
}
