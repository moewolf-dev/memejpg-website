import { describe, expect, it } from 'vitest'

import { useCustomPresets } from './useCustomPresets'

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

describe('custom presets', () => {
  it('adds a size and persists it', () => {
    const storage = new MemoryStorage()
    const store = useCustomPresets(storage)
    const entry = store.add('Square 2000', 2000, 2000)
    expect(entry?.name).toBe('Square 2000')
    expect(useCustomPresets(storage).presets.value[0]).toMatchObject({ name: 'Square 2000', width: 2000, height: 2000 })
  })

  it('replaces an entry with the same name instead of duplicating', () => {
    const store = useCustomPresets(new MemoryStorage())
    store.add('Banner', 1200, 400)
    store.add('banner', 1200, 500)
    expect(store.presets.value).toHaveLength(1)
    expect(store.presets.value[0].height).toBe(500)
  })

  it('rejects empty names and non-positive sizes', () => {
    const store = useCustomPresets(new MemoryStorage())
    expect(store.add('   ', 100, 100)).toBeNull()
    expect(store.add('Zero', 0, 100)).toBeNull()
    expect(store.add('Negative', -10, 100)).toBeNull()
    expect(store.presets.value).toHaveLength(0)
  })

  it('removes by id', () => {
    const store = useCustomPresets(new MemoryStorage())
    const entry = store.add('Temp', 640, 480)!
    store.remove(entry.id)
    expect(store.presets.value).toHaveLength(0)
  })

  it('caps the list so storage cannot grow without bound', () => {
    const store = useCustomPresets(new MemoryStorage())
    for (let index = 0; index < 30; index += 1) store.add(`Size ${index}`, 100 + index, 100)
    expect(store.presets.value.length).toBeLessThanOrEqual(20)
  })

  it('survives corrupt storage', () => {
    const storage = new MemoryStorage()
    storage.setItem('memejpg-collage.custom-presets', '{not json')
    expect(useCustomPresets(storage).presets.value).toEqual([])
  })

  it('ignores entries that are not usable sizes', () => {
    const storage = new MemoryStorage()
    storage.setItem(
      'memejpg-collage.custom-presets',
      JSON.stringify([{ id: 'a', name: 'ok', width: 10, height: 10 }, { id: 'b', name: 'bad' }, 'x']),
    )
    expect(useCustomPresets(storage).presets.value.map((preset) => preset.id)).toEqual(['a'])
  })
})
