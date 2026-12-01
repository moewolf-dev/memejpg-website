import { describe, expect, it } from 'vitest'

import {
  buildJpegWithOrientation,
  normalizeOrientation,
  orientationTransform,
  readJpegOrientation,
  swapsAxes,
  type Orientation,
} from './exif'

const ORIENTATIONS: Orientation[] = [1, 2, 3, 4, 5, 6, 7, 8]

describe('readJpegOrientation', () => {
  it.each(ORIENTATIONS)('reads orientation %i from a big-endian EXIF segment', (orientation) => {
    expect(readJpegOrientation(buildJpegWithOrientation(orientation))).toBe(orientation)
  })

  it('returns null for PNG and other non-JPEG bytes', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
    expect(readJpegOrientation(png)).toBeNull()
    expect(readJpegOrientation(new Uint8Array())).toBeNull()
    expect(readJpegOrientation(new Uint8Array([0xff, 0xd8]))).toBeNull()
  })

  it('returns null when EXIF is absent but the JPEG is otherwise valid', () => {
    const plain = new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0x00, 0x02, 0xff, 0xd9])
    expect(readJpegOrientation(plain)).toBeNull()
  })

  it('skips a JFIF APP0 segment that precedes EXIF', () => {
    const app0 = new Uint8Array([
      0xff, 0xe0, 0x00, 0x10, // APP0, length 16
      0x4a, 0x46, 0x49, 0x46, 0x00, // "JFIF\0"
      0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
    ])
    const inner = buildJpegWithOrientation(6)
    const combined = new Uint8Array(inner.length + app0.length)
    combined.set(inner.slice(0, 2), 0) // SOI
    combined.set(app0, 2)
    combined.set(inner.slice(2), 2 + app0.length)
    expect(readJpegOrientation(combined)).toBe(6)
  })

  it('survives truncated and malformed segments', () => {
    const valid = buildJpegWithOrientation(3)
    for (const cut of [4, 10, 20, valid.length - 4]) {
      expect(() => readJpegOrientation(valid.slice(0, cut))).not.toThrow()
    }
    const bogus = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x02, 0x00, 0x00])
    expect(readJpegOrientation(bogus)).toBeNull()
  })

  it('rejects an out-of-range tag value', () => {
    const bad = buildJpegWithOrientation(1)
    // SOI (2) + segment header (4) + "Exif\0\0" (6) + TIFF value offset (19).
    bad[2 + 4 + 6 + 19] = 0x09
    expect(readJpegOrientation(bad)).toBeNull()
  })
})

describe('orientationTransform', () => {
  it('maps all eight EXIF values', () => {
    expect(orientationTransform(1)).toEqual({ rotate: 0, flipX: false, flipY: false })
    expect(orientationTransform(2)).toEqual({ rotate: 0, flipX: true, flipY: false })
    expect(orientationTransform(3)).toEqual({ rotate: 180, flipX: false, flipY: false })
    expect(orientationTransform(4)).toEqual({ rotate: 0, flipX: false, flipY: true })
    expect(orientationTransform(5)).toEqual({ rotate: 90, flipX: true, flipY: false })
    expect(orientationTransform(6)).toEqual({ rotate: 90, flipX: false, flipY: false })
    expect(orientationTransform(7)).toEqual({ rotate: 270, flipX: true, flipY: false })
    expect(orientationTransform(8)).toEqual({ rotate: 270, flipX: false, flipY: false })
  })

  it('swaps axes only for 5 to 8', () => {
    expect(ORIENTATIONS.map(swapsAxes)).toEqual([false, false, false, false, true, true, true, true])
  })
})

describe('normalizeOrientation', () => {
  it('accepts 1-8 and rejects everything else', () => {
    for (const value of ORIENTATIONS) expect(normalizeOrientation(value)).toBe(value)
    for (const value of [0, 9, -1, 1.5, Number.NaN]) expect(normalizeOrientation(value)).toBeNull()
  })
})
