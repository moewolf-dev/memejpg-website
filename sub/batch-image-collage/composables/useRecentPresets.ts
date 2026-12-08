/**
 * Recently used platform presets.
 *
 * A picker with 58 entries is slow to browse even with search; most people reuse a
 * handful of sizes. Stores ids only — the size itself lives in the preset table, so a
 * corrected size propagates instead of being frozen in storage.
 */

import { ref, type Ref } from 'vue'

const STORAGE_KEY = 'memejpg-collage.recent-presets'
const MAX_RECENT = 6

export interface RecentPresetStore {
  ids: Ref<string[]>
  remember: (id: string) => void
  clear: () => void
}

function read(storage: Storage | null): string[] {
  if (!storage) return []
  try {
    const parsed: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? '[]')
    if (!Array.isArray(parsed)) return []
    return parsed.filter((entry): entry is string => typeof entry === 'string').slice(0, MAX_RECENT)
  } catch {
    return []
  }
}

function write(storage: Storage | null, ids: string[]): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(ids))
  } catch {
    // Private mode can reject writes; the in-memory list still works.
  }
}

export function useRecentPresets(storage: Storage | null): RecentPresetStore {
  const ids = ref<string[]>(read(storage))

  function remember(id: string): void {
    if (id.startsWith('custom-')) return
    ids.value = [id, ...ids.value.filter((entry) => entry !== id)].slice(0, MAX_RECENT)
    write(storage, ids.value)
  }

  function clear(): void {
    ids.value = []
    write(storage, ids.value)
  }

  return { ids, remember, clear }
}
