import { describe, expect, it } from 'vitest'

import { detectImageSignature, inspectSignature, MAGIC_HEAD_BYTES, MAX_MAGIC_FILE_BYTES, normalizeMagicConfig } from './magic-detect'

function bytes(...values: number[]): Uint8Array {
  return new Uint8Array(values)
}
function ascii(text: string): number[] {
  return Array.from(text).map((char) => char.charCodeAt(0))
}

describe('magic-byte signature detection', () => {
  it('detects common image signatures from short headers', () => {
    expect(detectImageSignature(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toMatchObject({ format: 'png', mime: 'image/png', extensions: ['png'] })
    expect(detectImageSignature(bytes(0xff, 0xd8, 0xff, 0xe0))).toMatchObject({ format: 'jpeg', mime: 'image/jpeg', extensions: ['jpg', 'jpeg'] })
    expect(detectImageSignature(bytes(...ascii('GIF89a')))).toMatchObject({ format: 'gif', mime: 'image/gif' })
    expect(detectImageSignature(bytes(...ascii('RIFF'), 0, 0, 0, 0, ...ascii('WEBP')))).toMatchObject({ format: 'webp', mime: 'image/webp' })
    expect(detectImageSignature(bytes(0x42, 0x4d, 0, 0))).toMatchObject({ format: 'bmp', mime: 'image/bmp' })
    expect(detectImageSignature(bytes(0x49, 0x49, 0x2a, 0x00))).toMatchObject({ format: 'tiff', mime: 'image/tiff' })
    expect(detectImageSignature(bytes(0x00, 0x00, 0x01, 0x00))).toMatchObject({ format: 'ico', mime: 'image/x-icon' })
    expect(detectImageSignature(bytes(0, 0, 0, 24, ...ascii('ftyp'), ...ascii('avif')))).toMatchObject({ format: 'avif', mime: 'image/avif' })
    expect(detectImageSignature(bytes(0, 0, 0, 24, ...ascii('ftyp'), ...ascii('heic')))).toMatchObject({ format: 'heif', mime: 'image/heif' })
    expect(detectImageSignature(bytes(1, 2, 3, 4))).toBeNull()
    expect(MAGIC_HEAD_BYTES).toBe(4096)
    expect(MAX_MAGIC_FILE_BYTES).toBe(67_108_864)
    expect(normalizeMagicConfig({})).toEqual({ config: {}, warnings: [] })
    expect(normalizeMagicConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
  })

  it('flags extension and MIME mismatches and reports unknown conservatively', () => {
    const pngHead = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)
    expect(inspectSignature('photo.jpg', 'image/jpeg', pngHead)).toMatchObject({
      detected: { format: 'png' },
      declaredExtension: 'jpg',
      declaredMime: 'image/jpeg',
      extensionMatches: false,
      mimeMatches: false,
      warnings: ['extension-mismatch', 'mime-mismatch'],
      headerBytesRead: 8,
    })
    expect(inspectSignature('photo.png', 'image/png', pngHead)).toMatchObject({
      extensionMatches: true,
      mimeMatches: true,
      warnings: [],
    })
    expect(inspectSignature('photo.JPEG', 'image/jpg', bytes(0xff, 0xd8, 0xff, 0xe0))).toMatchObject({
      extensionMatches: true,
      mimeMatches: true,
      warnings: [],
    })
    expect(inspectSignature('mystery.png', 'image/png', bytes(1, 2, 3, 4))).toMatchObject({
      detected: null,
      extensionMatches: null,
      mimeMatches: null,
      warnings: ['unknown-signature'],
    })
    expect(inspectSignature('tiny.bin', '', bytes(1, 2))).toMatchObject({
      detected: null,
      declaredExtension: 'bin',
      declaredMime: null,
      warnings: ['header-too-short', 'unknown-signature'],
    })
  })
})
