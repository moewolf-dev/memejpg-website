import { describe, expect, it } from 'vitest'

import { useRecentPresets } from './useRecentPresets'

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

describe('recent presets', () => {
  it('keeps the newest first and de-duplicates', () => {
    const store = useRecentPresets(new MemoryStorage())
    store.remember('ig-feed')
    store.remember('x-post')
    store.remember('ig-feed')
    expect(store.ids.value).toEqual(['ig-feed', 'x-post'])
  })

  it('caps the list', () => {
    const store = useRecentPresets(new MemoryStorage())
    for (let index = 0; index < 10; index += 1) store.remember(`preset-${index}`)
    expect(store.ids.value).toHaveLength(6)
    expect(store.ids.value[0]).toBe('preset-9')
  })

  it('survives a reload and corrupt storage', () => {
    const storage = new MemoryStorage()
    useRecentPresets(storage).remember('ig-feed')
    expect(useRecentPresets(storage).ids.value).toEqual(['ig-feed'])

    storage.setItem('memejpg-collage.recent-presets', '{oops')
    expect(useRecentPresets(storage).ids.value).toEqual([])
  })

  it('does not store custom sizes: they are not resolvable elsewhere', () => {
    const store = useRecentPresets(new MemoryStorage())
    store.remember('custom-abc')
    expect(store.ids.value).toEqual([])
  })

  it('clears', () => {
    const storage = new MemoryStorage()
    const store = useRecentPresets(storage)
    store.remember('ig-feed')
    store.clear()
    expect(store.ids.value).toEqual([])
    expect(useRecentPresets(storage).ids.value).toEqual([])
  })
})
