/**
 * User-defined output sizes ("my sizes").
 *
 * Kept in localStorage next to the layout pins: it is a preference, not part of the
 * collage configuration, so it must never end up in a share link. Storage is injected
 * so the behaviour can be unit-tested without a browser.
 */

import { ref, type Ref } from 'vue'

const STORAGE_KEY = 'memejpg-collage.custom-presets'
const MAX_CUSTOM = 20
const MAX_NAME = 40

export interface CustomPreset {
  id: string
  name: string
  width: number
  height: number
  createdAt: number
}

export interface CustomPresetStore {
  presets: Ref<CustomPreset[]>
  add: (name: string, width: number, height: number) => CustomPreset | null
  remove: (id: string) => void
}

function read(storage: Storage | null): CustomPreset[] {
  if (!storage) return []
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((entry): entry is CustomPreset => {
        if (typeof entry !== 'object' || entry === null) return false
        const candidate = entry as Partial<CustomPreset>
        return (
          typeof candidate.id === 'string' &&
          typeof candidate.name === 'string' &&
          Number.isFinite(candidate.width) &&
          Number.isFinite(candidate.height)
        )
      })
      .slice(0, MAX_CUSTOM)
  } catch {
    // Corrupt storage must not break the picker.
    return []
  }
}

function write(storage: Storage | null, presets: CustomPreset[]): void {
  if (!storage) return
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(presets))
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

export function useCustomPresets(storage: Storage | null = safeStorage()): CustomPresetStore {
  const presets = ref<CustomPreset[]>(read(storage))

  function add(name: string, width: number, height: number): CustomPreset | null {
    const trimmed = name.trim().slice(0, MAX_NAME)
    const w = Math.round(width)
    const h = Math.round(height)
    if (trimmed === '' || !Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1) return null

    // Same name replaces the old entry instead of piling up duplicates.
    const existing = presets.value.find((preset) => preset.name.toLowerCase() === trimmed.toLowerCase())
    const entry: CustomPreset = {
      id: existing?.id ?? `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      width: w,
      height: h,
      createdAt: existing?.createdAt ?? Date.now(),
    }
    presets.value = [entry, ...presets.value.filter((preset) => preset.id !== entry.id)].slice(0, MAX_CUSTOM)
    write(storage, presets.value)
    return entry
  }

  function remove(id: string): void {
    presets.value = presets.value.filter((preset) => preset.id !== id)
    write(storage, presets.value)
  }

  return { presets, add, remove }
}
