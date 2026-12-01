import { describe, expect, it } from 'vitest'

import {
  detectCapabilities,
  encodableMimes,
  isEncodable,
  resolveOutputMime,
  type CapabilityEnvironment,
} from './capabilities'

function env(overrides: Partial<CapabilityEnvironment> = {}): CapabilityEnvironment {
  return {
    hasOffscreenCanvas: true,
    hasCreateImageBitmap: true,
    hasShowDirectoryPicker: true,
    hasShowSaveFilePicker: true,
    hasCanShare: true,
    canShareFiles: true,
    toDataURL: (mime) => `data:${mime};base64,AAAA`,
    ...overrides,
  }
}

describe('detectCapabilities', () => {
  it('reports a modern browser', () => {
    const capabilities = detectCapabilities(env())
    expect(capabilities.offscreenCanvas).toBe(true)
    expect(capabilities.imageBitmap).toBe(true)
    expect(capabilities.fileSystemAccess).toBe(true)
    expect(capabilities.webShareFiles).toBe(true)
    expect(capabilities.encodable['image/webp']).toBe(true)
    expect(capabilities.summary.tier).toBe('modern')
    expect(capabilities.summary.notes).toEqual([])
  })

  it('degrades when createImageBitmap is missing', () => {
    const capabilities = detectCapabilities(env({ hasCreateImageBitmap: false }))
    expect(capabilities.summary.tier).toBe('degraded')
    expect(capabilities.summary.notes.join()).toContain('createImageBitmap')
  })

  it('is limited without OffscreenCanvas or the directory picker', () => {
    expect(detectCapabilities(env({ hasOffscreenCanvas: false })).summary.tier).toBe('limited')
    expect(detectCapabilities(env({ hasShowDirectoryPicker: false })).summary.tier).toBe('limited')
    expect(detectCapabilities(env({ hasShowDirectoryPicker: false })).summary.notes.join()).toContain('directory')
  })

  it('treats Web Share as unavailable without a successful probe', () => {
    expect(detectCapabilities(env({ hasCanShare: false })).webShareFiles).toBe(false)
    expect(detectCapabilities(env({ hasCanShare: true, canShareFiles: false })).webShareFiles).toBe(false)
  })

  it('never claims an encoding it cannot prove', () => {
    expect(detectCapabilities(env({ toDataURL: undefined })).encodable['image/webp']).toBe(false)
    // Browsers fall back to PNG for unsupported types.
    const pngOnly = detectCapabilities(env({ toDataURL: () => 'data:image/png;base64,AA' }))
    expect(pngOnly.encodable['image/png']).toBe(true)
    expect(pngOnly.encodable['image/webp']).toBe(false)
    expect(pngOnly.encodable['image/jpeg']).toBe(false)
  })

  it('survives a throwing probe', () => {
    const capabilities = detectCapabilities(
      env({
        toDataURL: () => {
          throw new Error('tainted canvas')
        },
      }),
    )
    expect(capabilities.encodable['image/webp']).toBe(false)
  })
})

describe('mime helpers', () => {
  const full = detectCapabilities(env())

  it('accepts only known and probed MIME types', () => {
    expect(isEncodable(full, 'image/png')).toBe(true)
    expect(isEncodable(full, 'image/gif')).toBe(false)
    expect(isEncodable(detectCapabilities(env({ toDataURL: () => 'data:image/png;' })), 'image/webp')).toBe(false)
  })

  it('lists encodable formats in preference order', () => {
    expect(encodableMimes(full)).toEqual(['image/png', 'image/jpeg', 'image/webp'])
  })

  it('falls back to PNG when the request cannot be honoured', () => {
    const pngOnly = detectCapabilities(env({ toDataURL: () => 'data:image/png;' }))
    expect(resolveOutputMime(pngOnly, 'image/webp')).toEqual({ mime: 'image/png', fallback: true })
    expect(resolveOutputMime(full, 'image/webp')).toEqual({ mime: 'image/webp', fallback: false })
  })
})
