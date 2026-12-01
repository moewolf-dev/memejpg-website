import { unzipSync } from 'fflate'
import { describe, expect, it, vi } from 'vitest'

import { MAX_BATCH_COUNT } from '../core/limits'
import { MAX_ZIP_BYTES, ZipError, assertZipBudget, createZip, safeEntryName, zipFileName } from './zip'

function file(name: string, bytes = new Uint8Array([1, 2, 3])) {
  return { name, bytes }
}

describe('safeEntryName', () => {
  it('keeps ordinary names', () => {
    expect(safeEntryName('collage-001.png')).toBe('collage-001.png')
  })

  it('rejects traversal and absolute paths', () => {
    for (const name of ['../evil.png', 'a/../../b.png', '/etc/passwd', 'C:\\Windows\\x.png']) {
      expect(() => safeEntryName(name), name).toThrow(ZipError)
    }
  })

  it('keeps directory segments but sanitises each one', () => {
    // Sub-paths are allowed; traversal is not.
    expect(safeEntryName('folder\\image.png')).toBe('folder/image.png')
    expect(safeEntryName('a b/c d.png')).toBe('a-b/c-d.png')
    expect(safeEntryName('./a.png')).toBe('a.png')
  })

  it('rejects an empty result', () => {
    expect(() => safeEntryName('///')).toThrow(ZipError)
  })
})

describe('assertZipBudget', () => {
  it('accepts a normal batch', () => {
    expect(() => assertZipBudget([file('a'), file('b')])).not.toThrow()
  })

  it('rejects an empty batch', () => {
    expect(() => assertZipBudget([])).toThrow(/nothing to zip/)
  })

  it('rejects too many entries', () => {
    const files = Array.from({ length: MAX_BATCH_COUNT + 1 }, (_, index) => file(`f${index}`))
    expect(() => assertZipBudget(files)).toThrow(/too many files/)
  })

  it('rejects an oversized archive', () => {
    expect(() => assertZipBudget([{ bytes: new Uint8Array(MAX_ZIP_BYTES + 1) }])).toThrow(/exceed/)
  })
})

describe('createZip', () => {
  it('produces a real archive that can be unzipped', async () => {
    const archive = await createZip([file('a.png', new Uint8Array([1])), file('b.png', new Uint8Array([2, 2]))])
    const entries = unzipSync(archive)
    expect(Object.keys(entries).sort()).toEqual(['a.png', 'b.png'])
    expect(Array.from(entries['a.png'])).toEqual([1])
    expect(Array.from(entries['b.png'])).toEqual([2, 2])
  })

  it('rejects duplicate entry names', async () => {
    await expect(createZip([file('same.png'), file('same.png')])).rejects.toThrow(/duplicate/)
  })

  it('propagates a hostile name before zipping', async () => {
    const zipImpl = vi.fn()
    await expect(createZip([file('../escape.png')], { zipImpl })).rejects.toThrow(ZipError)
    expect(zipImpl).not.toHaveBeenCalled()
  })

  it('uses the injected implementation in tests', async () => {
    const zipImpl = vi.fn(async () => new Uint8Array([9, 9]))
    const result = await createZip([file('a.png')], { zipImpl })
    expect(result).toEqual(new Uint8Array([9, 9]))
    expect(zipImpl).toHaveBeenCalledWith({ 'a.png': new Uint8Array([1, 2, 3]) })
  })
})

describe('zipFileName', () => {
  it('includes the prefix and an ISO-ish date', () => {
    expect(zipFileName('memejpg-collage', new Date(2026, 11, 1))).toBe('memejpg-collage-2026-12-01.zip')
  })

  it('sanitises a hostile prefix', () => {
    expect(zipFileName('../x y', new Date(2026, 0, 5))).toBe('x-y-2026-01-05.zip')
  })
})
