import { describe, expect, it, vi } from 'vitest'

import { createDefaultConfig, type CollageConfig } from '../types/config'
import { CONFIG_SCHEMA_VERSION } from '../types/config'
import {
  RECENT_CONFIG_KEY,
  clearRecent,
  loadRecent,
  resolveInitialConfig,
  saveRecent,
  serializeRecent,
  toPersistable,
  type StorageLike,
} from './recent-config'

function memoryStorage(initial: Record<string, string> = {}): StorageLike & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  }
}

const customised: CollageConfig = createDefaultConfig({
  layoutId: 'heart',
  output: { width: 1440, height: 2560, presetId: 'ig-story' },
  style: { gap: 5, gapUnit: '%', padding: 10, paddingUnit: '%', radius: 8, borderWidth: 2, borderColor: '#112233', shadow: true },
  safeArea: { top: 20, right: 0, bottom: 0, left: 0 },
  seed: 42,
  count: 3,
})

describe('toPersistable', () => {
  it('drops the local asset id of an image background', () => {
    const config = createDefaultConfig({
      background: { kind: 'image', assetId: 'local:secret-photo.png', opacity: 0.8 },
    })
    const persisted = toPersistable(config)
    expect(persisted.background).toEqual({ kind: 'image', assetId: '', opacity: 0.8 })
  })

  it('never contains file names or paths', () => {
    const config = createDefaultConfig({
      background: { kind: 'image', assetId: '/Users/me/Photos/holiday.png', opacity: 1 },
    })
    const json = serializeRecent(config)
    expect(json).not.toContain('/Users/me')
    expect(json).not.toContain('holiday.png')
  })

  it('keeps public identifiers like the preset id', () => {
    expect(serializeRecent(customised)).toContain('ig-story')
  })
})

describe('saveRecent / loadRecent', () => {
  it('round-trips a configuration', () => {
    const storage = memoryStorage()
    saveRecent(storage, customised, 1000)
    const loaded = loadRecent(storage)
    expect(loaded?.config).toEqual(customised)
  })

  it('stores the schema version and timestamp', () => {
    const storage = memoryStorage()
    saveRecent(storage, customised, 1234)
    const payload = JSON.parse(storage.getItem(RECENT_CONFIG_KEY) ?? '{}')
    expect(payload.version).toBe(CONFIG_SCHEMA_VERSION)
    expect(payload.savedAt).toBe(1234)
  })

  it('ignores corrupted, empty and foreign payloads', () => {
    expect(loadRecent(memoryStorage())).toBeNull()
    expect(loadRecent(memoryStorage({ [RECENT_CONFIG_KEY]: 'not json' }))).toBeNull()
    expect(loadRecent(memoryStorage({ [RECENT_CONFIG_KEY]: '{"version":1}' }))).not.toBeNull()
    expect(loadRecent(memoryStorage({ [RECENT_CONFIG_KEY]: '[]' }))).toBeNull()
  })

  it('ignores a payload from a newer schema', () => {
    const storage = memoryStorage({
      [RECENT_CONFIG_KEY]: JSON.stringify({ version: CONFIG_SCHEMA_VERSION + 1, savedAt: 1, config: {} }),
    })
    expect(loadRecent(storage)).toBeNull()
  })

  it('survives a storage that throws', () => {
    const hostile: StorageLike = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
      removeItem: () => {
        throw new Error('blocked')
      },
    }
    expect(loadRecent(hostile)).toBeNull()
    expect(() => saveRecent(hostile, customised)).not.toThrow()
    expect(() => clearRecent(hostile)).not.toThrow()
  })

  it('clears the stored config', () => {
    const storage = memoryStorage()
    saveRecent(storage, customised)
    clearRecent(storage)
    expect(loadRecent(storage)).toBeNull()
  })
})

describe('resolveInitialConfig', () => {
  it('prefers URL parameters over the stored config', () => {
    const storage = memoryStorage()
    saveRecent(storage, customised)

    const resolved = resolveInitialConfig({ search: '?v=2&l=spiral&w=800&h=800', storage })
    expect(resolved.source).toBe('url')
    expect(resolved.config.layoutId).toBe('spiral')
    expect(resolved.config.output.width).toBe(800)
  })

  it('falls back to the stored config when the URL has none', () => {
    const storage = memoryStorage()
    saveRecent(storage, customised)

    const resolved = resolveInitialConfig({ search: '?utm_source=x', storage })
    expect(resolved.source).toBe('recent')
    expect(resolved.config.layoutId).toBe('heart')
  })

  it('ignores a stored config that equals the defaults', () => {
    const storage = memoryStorage()
    saveRecent(storage, createDefaultConfig())
    expect(resolveInitialConfig({ search: '', storage }).source).toBe('default')
  })

  it('returns defaults without storage', () => {
    expect(resolveInitialConfig({ search: '' }).source).toBe('default')
    expect(resolveInitialConfig({ search: '', storage: null }).config).toEqual(createDefaultConfig())
  })

  it('reports URL warnings instead of failing', () => {
    const resolved = resolveInitialConfig({ search: '?v=2&bg=solid:not-a-colour', storage: null })
    expect(resolved.source).toBe('url')
    expect(resolved.warnings.length).toBeGreaterThan(0)
  })
})

describe('browser storage probe', () => {
  it('returns null when localStorage throws', async () => {
    const { browserStorage } = await import('./recent-config')
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('private mode')
    })
    expect(browserStorage()).toBeNull()
    spy.mockRestore()
  })
})
