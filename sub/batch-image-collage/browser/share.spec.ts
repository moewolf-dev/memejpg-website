import { describe, expect, it, vi } from 'vitest'

import type { EncodedFile } from '../tasks/executor'
import { canShareThisFile, shareFile, type ShareEnvironment } from './share'

const file: EncodedFile = {
  name: 'collage.png',
  mime: 'image/png',
  bytes: new Uint8Array([1, 2, 3]),
  width: 10,
  height: 10,
}

function env(overrides: ShareEnvironment = {}): ShareEnvironment {
  return {
    canShare: vi.fn(() => true),
    share: vi.fn(async () => undefined),
    ...overrides,
  }
}

describe('canShareThisFile', () => {
  it('requires both canShare and share', () => {
    expect(canShareThisFile(file, { canShare: () => true })).toBe(false)
    expect(canShareThisFile(file, { share: async () => undefined })).toBe(false)
    expect(canShareThisFile(file, env())).toBe(true)
  })

  it('returns false when the platform rejects the file', () => {
    expect(canShareThisFile(file, env({ canShare: () => false }))).toBe(false)
  })

  it('survives a throwing canShare', () => {
    expect(
      canShareThisFile(
        file,
        env({
          canShare: () => {
            throw new Error('nope')
          },
        }),
      ),
    ).toBe(false)
  })
})

describe('shareFile', () => {
  it('reports unsupported without calling share', async () => {
    const share = vi.fn(async () => undefined)
    const outcome = await shareFile(file, env({ canShare: () => false, share }))
    expect(outcome).toBe('unsupported')
    expect(share).not.toHaveBeenCalled()
  })

  it('shares and reports success', async () => {
    const share = vi.fn(async () => undefined)
    expect(await shareFile(file, env({ share }))).toBe('shared')
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ title: 'collage.png' }))
  })

  it('treats a dismissed sheet as cancelled, not failed', async () => {
    const abort = Object.assign(new Error('cancelled'), { name: 'AbortError' })
    expect(await shareFile(file, env({ share: async () => Promise.reject(abort) }))).toBe('cancelled')
  })

  it('reports a real failure', async () => {
    expect(await shareFile(file, env({ share: async () => Promise.reject(new Error('boom')) }))).toBe('failed')
  })
})
