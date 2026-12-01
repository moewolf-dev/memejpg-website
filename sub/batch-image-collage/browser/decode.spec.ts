import { describe, expect, it, vi } from 'vitest'

import type { DecodeRequest } from '../tasks/executor'
import { DecodeError, clampTarget, createDecoder, type DecodeAdapters, type DecodeSource } from './decode'

function source(overrides: Partial<DecodeSource> = {}): DecodeSource {
  return {
    id: 'a',
    blob: new Blob([new Uint8Array([1, 2, 3])]),
    bytes: new Uint8Array([1, 2, 3]),
    format: 'png',
    name: 'a.png',
    ...overrides,
  }
}

function request(overrides: Partial<DecodeRequest> = {}): DecodeRequest {
  return { candidateId: 'a', targetWidth: 400, targetHeight: 300, ...overrides }
}

function adapters(overrides: Partial<DecodeAdapters> = {}): DecodeAdapters {
  return {
    bitmap: vi.fn(async () => ({ image: { kind: 'bitmap' }, width: 400, height: 300 })),
    image: vi.fn(async () => ({ image: { kind: 'img' }, width: 400, height: 300 })),
    ...overrides,
  }
}

describe('createDecoder', () => {
  it('uses the bitmap path for raster formats', async () => {
    const deps = adapters()
    const decode = createDecoder(new Map([['a', source()]]), deps)
    const result = await decode(request())

    expect(result.path).toBe('bitmap')
    expect(result.bitmap).toEqual({ kind: 'bitmap' })
    expect(result.width).toBe(400)
    expect(deps.image).not.toHaveBeenCalled()
  })

  it('always uses the image path for SVG', async () => {
    const deps = adapters()
    const decode = createDecoder(
      new Map([['a', source({ format: 'svg', bytes: new Uint8Array([60, 115, 118, 103]) })]]),
      deps,
    )
    const result = await decode(request())
    expect(result.path).toBe('image-fallback')
    expect(deps.bitmap).not.toHaveBeenCalled()
  })

  it('falls back to the image path when bitmap decoding fails', async () => {
    const deps = adapters({
      bitmap: vi.fn(async () => {
        throw new Error('InvalidStateError')
      }),
    })
    const decode = createDecoder(new Map([['a', source()]]), deps)
    const result = await decode(request())
    expect(result.path).toBe('image-fallback')
  })

  it('reports COL-1002 when both paths fail', async () => {
    const deps = adapters({
      bitmap: vi.fn(async () => {
        throw new Error('bad')
      }),
      image: vi.fn(async () => {
        throw new Error('worse')
      }),
    })
    const decode = createDecoder(new Map([['a', source()]]), deps)
    await expect(decode(request())).rejects.toBeInstanceOf(DecodeError)
    await expect(decode(request())).rejects.toMatchObject({ code: 'COL-1002' })
  })

  it('reports COL-1002 for an unknown candidate id', async () => {
    const decode = createDecoder(new Map(), adapters())
    await expect(decode(request({ candidateId: 'missing' }))).rejects.toMatchObject({ code: 'COL-1002' })
  })

  it('passes the clamped target size and EXIF orientation to the adapter', async () => {
    const bitmap = vi.fn(async () => ({ image: {}, width: 10, height: 10 }))
    const orientation = vi.fn(() => 6 as const)
    const decode = createDecoder(new Map([['a', source()]]), { bitmap, orientation })

    await decode(request({ targetWidth: 99_999, targetHeight: 50 }))
    expect(bitmap).toHaveBeenCalledWith(expect.anything(), { width: 4096, height: 50 }, 6)
  })

  it('defaults the orientation to upright when no reader is supplied', async () => {
    const bitmap = vi.fn(async () => ({ image: {}, width: 10, height: 10 }))
    const decode = createDecoder(new Map([['a', source()]]), { bitmap })
    const result = await decode(request())
    expect(result.orientation).toBe(1)
    expect(bitmap).toHaveBeenCalledWith(expect.anything(), expect.anything(), 1)
  })

  it('marks animated formats as first-frame only', async () => {
    const decode = createDecoder(new Map([['a', source({ format: 'gif' })]]), adapters())
    expect((await decode(request())).firstFrameOnly).toBe(true)

    const png = createDecoder(new Map([['a', source()]]), adapters())
    expect((await png(request())).firstFrameOnly).toBe(false)
  })

  it('flags a downgraded decode when the adapter returned fewer pixels', async () => {
    const decode = createDecoder(
      new Map([['a', source()]]),
      adapters({ bitmap: async () => ({ image: {}, width: 100, height: 75 }) }),
    )
    const result = await decode(request({ targetWidth: 400, targetHeight: 300 }))
    expect(result.downgraded).toBe(true)
  })

  it('requires at least one adapter', () => {
    expect(() => createDecoder(new Map(), {})).toThrow(/at least one decode adapter/)
  })
})

describe('clampTarget', () => {
  it('keeps a normal target unchanged', () => {
    expect(clampTarget(1080, 1920)).toEqual({ width: 1080, height: 1920 })
  })

  it('clamps edges to the ceiling', () => {
    expect(clampTarget(9999, 9999)).toEqual({ width: 4096, height: 4096 })
  })

  it('repairs non-positive and non-finite input', () => {
    expect(clampTarget(0, Number.NaN)).toEqual({ width: 1, height: 1 })
    expect(clampTarget(-5, -1)).toEqual({ width: 1, height: 1 })
  })
})
