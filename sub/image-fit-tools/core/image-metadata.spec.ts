import { describe, expect, it } from 'vitest'

import { jpegOrientation, readRasterMetadata, sniffFormat } from './image-metadata'

function withHeader(size: number, copies: Array<[offset: number, values: number[]]>) {
  const bytes = new Uint8Array(size)
  for (const [offset, values] of copies) bytes.set(values, offset)
  return bytes
}

describe('image metadata sniffing', () => {
  it('reads PNG dimensions without decoding', () => {
    const bytes = withHeader(24, [
      [0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
      [12, [0x49, 0x48, 0x44, 0x52]],
      [16, [0, 0, 0x04, 0x00]],
      [20, [0, 0, 0x03, 0x00]],
    ])
    expect(sniffFormat(bytes)).toBe('png')
    expect(readRasterMetadata(bytes)).toMatchObject({ format: 'png', width: 1024, height: 768, orientation: 1 })
  })

  it('reads GIF dimensions', () => {
    const bytes = new Uint8Array(10)
    bytes.set([0x47, 0x49, 0x46, 0x38, 0x39, 0x61], 0)
    bytes.set([0x40, 0x01, 0xf0, 0x00], 6)
    expect(readRasterMetadata(bytes)).toMatchObject({ format: 'gif', width: 320, height: 240 })
  })

  it('reads BMP dimensions', () => {
    const bytes = new Uint8Array(26)
    bytes.set([0x42, 0x4d], 0)
    bytes.set([40, 0, 0, 0], 14)
    bytes.set([0x20, 0x03, 0, 0], 18)
    bytes.set([0x58, 0x02, 0, 0], 22)
    expect(readRasterMetadata(bytes)).toMatchObject({ format: 'bmp', width: 800, height: 600 })
  })

  it('reads extended WebP dimensions', () => {
    const bytes = new Uint8Array(30)
    bytes.set([0x52, 0x49, 0x46, 0x46], 0)
    bytes.set([0x57, 0x45, 0x42, 0x50], 8)
    bytes.set([0x56, 0x50, 0x38, 0x58], 12)
    bytes.set([0xff, 0x03, 0x00], 24) // 1024
    bytes.set([0xff, 0x07, 0x00], 27) // 2048
    expect(readRasterMetadata(bytes)).toMatchObject({ format: 'webp', width: 1024, height: 2048 })
  })

  it('returns null for unknown bytes', () => {
    expect(readRasterMetadata(new Uint8Array([1, 2, 3, 4]))).toBeNull()
    expect(jpegOrientation(new Uint8Array([1, 2, 3, 4]))).toBe(1)
  })
})
