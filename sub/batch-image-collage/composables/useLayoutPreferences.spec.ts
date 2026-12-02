import { beforeEach, describe, expect, it } from 'vitest'

import { useLayoutPreferences } from './useLayoutPreferences'

class MemoryStorage implements Storage {
  private data = new Map<string, string>()
  get length() {
    return this.data.size
  }
  clear() {
    this.data.clear()
  }
  getItem(key: string) {
    return this.data.get(key) ?? null
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null
  }
  removeItem(key: string) {
    this.data.delete(key)
  }
  setItem(key: string, value: string) {
    this.data.set(key, value)
  }
}

describe('layout preferences (I-03)', () => {
  let storage: MemoryStorage

  beforeEach(() => {
    storage = new MemoryStorage()
  })

  it('pins and unpins a layout, persisting across instances', () => {
    const first = useLayoutPreferences(storage)
    first.toggleFavorite('wave-curve')
    expect(first.isFavorite('wave-curve')).toBe(true)

    const second = useLayoutPreferences(storage)
    expect(second.favorites.value).toEqual(['wave-curve'])

    second.toggleFavorite('wave-curve')
    expect(second.isFavorite('wave-curve')).toBe(false)
    expect(new MemoryStorage().getItem('memejpg-collage.layout-favorites')).toBeNull()
  })

  it('ranks pinned layouts first without reordering the rest', () => {
    const prefs = useLayoutPreferences(storage)
    prefs.toggleFavorite('wave-curve')
    const items = [
      { value: 'free-grid' },
      { value: 'wave-curve' },
      { value: 'nine-grid' },
    ]
    expect(prefs.rank(items).map((item) => item.value)).toEqual(['wave-curve', 'free-grid', 'nine-grid'])
  })

  it('survives corrupt storage', () => {
    storage.setItem('memejpg-collage.layout-favorites', '{not json')
    const prefs = useLayoutPreferences(storage)
    expect(prefs.favorites.value).toEqual([])
  })

  it('ignores non-string entries', () => {
    storage.setItem('memejpg-collage.layout-favorites', '["a",1,null,{"x":1}]')
    expect(useLayoutPreferences(storage).favorites.value).toEqual(['a'])
  })

  it('matches labels case-insensitively and treats blank as everything', () => {
    const prefs = useLayoutPreferences(storage)
    expect(prefs.matches('wave-curve', 'Wave', 'wav')).toBe(true)
    expect(prefs.matches('wave-curve', 'Wave', 'WAV')).toBe(true)
    expect(prefs.matches('wave-curve', 'Wave', 'hex')).toBe(false)
    expect(prefs.matches('wave-curve', 'Wave', '   ')).toBe(true)
  })
})
