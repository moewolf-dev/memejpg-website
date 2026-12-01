import { describe, expect, it, vi } from 'vitest'

import { contentHash, fnv1a64 } from './hash'

describe('fnv1a64', () => {
  it('is deterministic and 16 hex characters', () => {
    const a = fnv1a64(new Uint8Array([1, 2, 3]))
    expect(a).toBe(fnv1a64(new Uint8Array([1, 2, 3])))
    expect(a).toMatch(/^[0-9a-f]{16}$/)
  })

  it('differs for different content', () => {
    expect(fnv1a64(new Uint8Array([1, 2, 3]))).not.toBe(fnv1a64(new Uint8Array([3, 2, 1])))
  })

  it('handles empty input', () => {
    expect(fnv1a64(new Uint8Array())).toMatch(/^[0-9a-f]{16}$/)
  })
})

describe('contentHash', () => {
  it('uses SHA-256 when SubtleCrypto is available', async () => {
    const digest = vi.fn(async () => new Uint8Array([0xab, 0xcd]).buffer)
    const hash = await contentHash(new Uint8Array([1, 2, 3]), { subtle: { digest } })
    expect(hash).toBe('sha256:abcd')
    expect(digest).toHaveBeenCalledWith('SHA-256', expect.any(ArrayBuffer))
  })

  it('falls back to FNV when there is no SubtleCrypto', async () => {
    const hash = await contentHash(new Uint8Array([1, 2, 3]), {})
    expect(hash.startsWith('fnv1a64:')).toBe(true)
  })

  it('falls back when SubtleCrypto throws (insecure context)', async () => {
    const digest = vi.fn(async () => {
      throw new Error('subtle unavailable')
    })
    const hash = await contentHash(new Uint8Array([1, 2, 3]), { subtle: { digest } })
    expect(hash.startsWith('fnv1a64:')).toBe(true)
  })

  it('produces a stable hash for identical bytes', async () => {
    const fake = { subtle: { digest: async () => new Uint8Array([9]).buffer } }
    const a = await contentHash(new Uint8Array([1, 2, 3]), fake)
    const b = await contentHash(new Uint8Array([1, 2, 3]), fake)
    expect(a).toBe(b)
  })
})
