import { describe, expect, it, vi } from 'vitest'

import type { EncodeRequest } from '../tasks/executor'
import { EncodeError, clampQuality, createEncoder, type EncodeAdapters } from './encode'

function request(overrides: Partial<EncodeRequest> = {}): EncodeRequest {
  return { mime: 'image/png', width: 1080, height: 1080, ...overrides }
}

function adapters(overrides: Partial<EncodeAdapters> = {}) {
  const encode = vi.fn(async (_handle: unknown, mime: string) => new Blob([new Uint8Array([1, 2, 3])], { type: mime }))
  const supportsMime = vi.fn((mime: string) => ['image/png', 'image/jpeg', 'image/webp'].includes(mime))
  return { encode, supportsMime, ...overrides }
}

describe('clampQuality', () => {
  it('has no quality for PNG', () => {
    expect(clampQuality('image/png', 0.5)).toBeUndefined()
  })

  it('defaults and clamps for lossy formats', () => {
    expect(clampQuality('image/jpeg')).toBe(0.92)
    expect(clampQuality('image/webp')).toBe(0.9)
    expect(clampQuality('image/jpeg', 0)).toBe(0.01)
    expect(clampQuality('image/jpeg', 5)).toBe(1)
    expect(clampQuality('image/jpeg', Number.NaN)).toBe(0.92)
  })
})

describe('createEncoder', () => {
  it('produces a file with the documented name', async () => {
    const deps = adapters()
    const encode = createEncoder(deps, { layoutId: 'nine-grid', presetId: 'ig-story' })
    const file = await encode({}, request({ width: 1440, height: 2560 }))

    expect(file.name).toBe('ig-story-nine-grid-001-1440x2560.png')
    expect(file.mime).toBe('image/png')
    expect(file.bytes).toEqual(new Uint8Array([1, 2, 3]))
    expect(file.width).toBe(1440)
    expect(file.height).toBe(2560)
  })

  it('increments the sequence for each file in a batch', async () => {
    const encode = createEncoder(adapters(), { layoutId: 'heart' })
    const names = []
    for (let index = 0; index < 3; index += 1) names.push((await encode({}, request())).name)
    expect(names).toEqual(['heart-001-1080x1080.png', 'heart-002-1080x1080.png', 'heart-003-1080x1080.png'])
  })

  it('passes the clamped quality to the adapter', async () => {
    const deps = adapters()
    const encode = createEncoder(deps, { layoutId: 'heart' })
    await encode({}, request({ mime: 'image/jpeg', quality: 0.5 }))
    // The 4th argument is the optional flatten colour (E-11); undefined when absent.
    expect(deps.encode).toHaveBeenCalledWith({}, 'image/jpeg', 0.5, undefined)

    await encode({}, request({ mime: 'image/png', quality: 0.5 }))
    expect(deps.encode).toHaveBeenLastCalledWith({}, 'image/png', undefined, undefined)
  })

  it('rejects an unsupported MIME before encoding', async () => {
    const deps = adapters({
      supportsMime: (mime) => mime !== 'image/avif',
    })
    const encode = createEncoder(deps, { layoutId: 'heart' })
    await expect(encode({}, request({ mime: 'image/avif' }))).rejects.toMatchObject({ code: 'COL-4003' })
    expect(deps.encode).not.toHaveBeenCalled()
  })

  it('detects a silent format substitution', async () => {
    // Safari returns PNG when asked for WebP.
    const deps = adapters({
      encode: vi.fn(async () => new Blob([new Uint8Array([1])], { type: 'image/png' })),
    })
    const encode = createEncoder(deps, { layoutId: 'heart' })
    await expect(encode({}, request({ mime: 'image/webp' }))).rejects.toBeInstanceOf(EncodeError)
    await expect(encode({}, request({ mime: 'image/webp' }))).rejects.toMatchObject({ code: 'COL-4003' })
  })

  it('rejects an empty encode result', async () => {
    const deps = adapters({ encode: vi.fn(async () => new Blob([], { type: 'image/png' })) })
    const encode = createEncoder(deps, { layoutId: 'heart' })
    await expect(encode({}, request())).rejects.toMatchObject({ code: 'COL-4003' })
  })

  it('includes the prefix when provided', async () => {
    const encode = createEncoder(adapters(), { layoutId: 'heart', prefix: '2026-12-01' })
    expect((await encode({}, request())).name).toBe('2026-12-01-heart-001-1080x1080.png')
  })
})
