import { describe, expect, it, vi } from 'vitest'

import { BYTES_PER_PIXEL, estimateBytes, formatBytes, sampleMemory, sampleMemorySync } from './memory'

describe('estimateBytes', () => {
  it('assumes four bytes per RGBA pixel', () => {
    expect(estimateBytes(1000)).toBe(1000 * BYTES_PER_PIXEL)
  })

  it('returns zero for nonsense input', () => {
    expect(estimateBytes(0)).toBe(0)
    expect(estimateBytes(-5)).toBe(0)
    expect(estimateBytes(Number.NaN)).toBe(0)
  })
})

describe('sampleMemorySync', () => {
  it('prefers the heap size when the browser exposes it', () => {
    const sample = sampleMemorySync(10, { performance: { memory: { usedJSHeapSize: 5_000_000 } } })
    expect(sample).toEqual({ kind: 'heap', bytes: 5_000_000, decodedPixels: 10 })
  })

  it('falls back to an estimate elsewhere', () => {
    expect(sampleMemorySync(10, {})).toEqual({ kind: 'estimated', bytes: 40, decodedPixels: 10 })
  })

  it('ignores a zero or negative heap reading', () => {
    expect(sampleMemorySync(10, { performance: { memory: { usedJSHeapSize: 0 } } }).kind).toBe('estimated')
  })
})

describe('sampleMemory', () => {
  it('uses the precise API when it works', async () => {
    const sample = await sampleMemory(10, {
      performance: { measureUserAgentSpecificMemory: async () => ({ bytes: 1234 }) },
    })
    expect(sample).toEqual({ kind: 'measured', bytes: 1234, decodedPixels: 10 })
  })

  it('falls back when the API rejects (missing isolation)', async () => {
    const sample = await sampleMemory(10, {
      performance: {
        measureUserAgentSpecificMemory: async () => {
          throw new Error('not isolated')
        },
        memory: { usedJSHeapSize: 99 },
      },
    })
    expect(sample).toEqual({ kind: 'heap', bytes: 99, decodedPixels: 10 })
  })

  it('falls back when the API returns a useless value', async () => {
    const sample = await sampleMemory(10, {
      performance: { measureUserAgentSpecificMemory: async () => ({ bytes: 0 }) },
    })
    expect(sample.kind).toBe('estimated')
  })

  it('never throws', async () => {
    const spy = vi.fn(async () => {
      throw new Error('boom')
    })
    await expect(sampleMemory(1, { performance: { measureUserAgentSpecificMemory: spy } })).resolves.toBeTruthy()
  })
})

describe('formatBytes', () => {
  it('formats across units', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatBytes(12 * 1024 * 1024)).toBe('12 MB')
    expect(formatBytes(3.4 * 1024 * 1024 * 1024)).toBe('3.4 GB')
  })

  it('does not crash on nonsense', () => {
    expect(formatBytes(Number.NaN)).toBe('0 B')
    expect(formatBytes(-1)).toBe('0 B')
  })
})
