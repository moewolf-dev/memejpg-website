import { unzipSync } from 'fflate'
import { describe, expect, it } from 'vitest'

import { zipStore } from '../../src/lib/zip-store'

describe('zipStore', () => {
  it('produces an archive readable by standard unzippers', () => {
    const archive = zipStore(
      {
        'a.png': new Uint8Array([1, 2, 3]),
        'nested/empty.bin': new Uint8Array(0),
        'nested/日本語.txt': new TextEncoder().encode('hello'),
      },
      new Date(2026, 11, 26, 12, 34, 56),
    )
    const entries = unzipSync(archive)
    expect(Object.keys(entries).sort()).toEqual(['a.png', 'nested/empty.bin', 'nested/日本語.txt'])
    expect(Array.from(entries['a.png'])).toEqual([1, 2, 3])
    expect(Array.from(entries['nested/empty.bin'])).toEqual([])
    expect(new TextDecoder().decode(entries['nested/日本語.txt'])).toBe('hello')
  })

  it('handles an empty archive and binary payloads with high bytes', () => {
    expect(unzipSync(zipStore({}))).toEqual({})
    const payload = Uint8Array.from({ length: 4096 }, (_, index) => (index * 37) & 255)
    const entries = unzipSync(zipStore({ 'blob.bin': payload }))
    expect(Array.from(entries['blob.bin'])).toEqual(Array.from(payload))
  })
})
