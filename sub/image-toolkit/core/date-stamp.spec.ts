import { describe, expect, it } from 'vitest'

import { applyOrientation, parseImageMetadata } from './exif'
import {
  DEFAULT_DATESTAMP_CONFIG,
  DATESTAMP_SEMANTICS,
  computeDateStampLayout,
  normalizeDateStampConfig,
  parseDateStampConfig,
  parseDateStampExif,
  parseExifDateTime,
  parseManualDate,
  resolveDateStampDate,
  stampDateOnRgba,
} from './date-stamp'

function expectCode(run: () => unknown, code: string): void {
  let caught: unknown
  try {
    run()
  } catch (error) {
    caught = error
  }
  expect((caught as { code?: string } | undefined)?.code).toBe(code)
}

interface ExifFixtureOptions {
  date?: string | null
  orientation?: number
  width?: number
  height?: number
  withDateTimeIfd0?: string | null
}

function makeExifJpeg({ date = '2026:12:26 10:00:00', orientation = 1, width = 64, height = 48, withDateTimeIfd0 = null }: ExifFixtureOptions = {}): Uint8Array {
  const bytes: number[] = [0x49, 0x49, 42, 0, 8, 0, 0, 0]
  const u16 = (value: number) => bytes.push(value & 0xff, (value >>> 8) & 0xff)
  const u32 = (value: number) => bytes.push(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff)
  const str = (value: string) => {
    for (const char of value) bytes.push(char.charCodeAt(0))
    bytes.push(0)
  }
  const pad = () => {
    if (bytes.length % 2 !== 0) bytes.push(0)
  }
  const setU32 = (at: number, value: number) => {
    bytes[at] = value & 0xff
    bytes[at + 1] = (value >>> 8) & 0xff
    bytes[at + 2] = (value >>> 16) & 0xff
    bytes[at + 3] = (value >>> 24) & 0xff
  }
  const hasExif = date !== null
  const ifd0Entries = 1 + (withDateTimeIfd0 !== null ? 1 : 0) + (hasExif ? 1 : 0)
  u16(ifd0Entries)
  u16(0x0112)
  u16(3)
  u32(1)
  u16(orientation)
  u16(0)
  let dateIfd0Patch = -1
  if (withDateTimeIfd0 !== null) {
    u16(0x0132)
    u16(2)
    u32(20)
    dateIfd0Patch = bytes.length
    u32(0)
  }
  let exifPatch = -1
  if (hasExif) {
    u16(0x8769)
    u16(4)
    u32(1)
    exifPatch = bytes.length
    u32(0)
  }
  u32(0)
  pad()
  if (withDateTimeIfd0 !== null) {
    setU32(dateIfd0Patch, bytes.length)
    str(withDateTimeIfd0)
    pad()
  }
  if (hasExif) {
    setU32(exifPatch, bytes.length)
    u16(1)
    u16(0x9003)
    u16(2)
    u32(20)
    const datePatch = bytes.length
    u32(0)
    u32(0)
    pad()
    setU32(datePatch, bytes.length)
    str(date)
    pad()
  }
  return wrapJpeg(new Uint8Array(bytes), width, height)
}

function wrapJpeg(tiff: Uint8Array | null, width: number, height: number): Uint8Array {
  const bytes: number[] = [0xff, 0xd8]
  const segment = (marker: number, payload: number[]) => {
    const length = payload.length + 2
    bytes.push(0xff, marker, (length >>> 8) & 0xff, length & 0xff, ...payload)
  }
  segment(0xe0, [0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0])
  if (tiff) segment(0xe1, [0x45, 0x78, 0x69, 0x66, 0, 0, ...Array.from(tiff)])
  segment(0xc0, [8, (height >>> 8) & 0xff, height & 0xff, (width >>> 8) & 0xff, width & 0xff, 1, 1, 0x11, 0])
  segment(0xda, [1, 1, 0, 0, 63, 0])
  bytes.push(0x12, 0x34, 0xff, 0xd9)
  return new Uint8Array(bytes)
}

describe('date-stamp EXIF parsing and manual fallback', () => {
  it('parses strict DateTimeOriginal and calendar validity without timezone or guessing', () => {
    expect(parseExifDateTime('2026:12:26 10:00:00')).toEqual({ date: '2026-12-26', raw: '2026:12:26 10:00:00' })
    expect(parseExifDateTime('2024:02:29 23:59:59')).toEqual({ date: '2024-02-29', raw: '2024:02:29 23:59:59' })
    expect(parseExifDateTime('2026:02:29 10:00:00')).toBeNull()
    expect(parseExifDateTime('2026:13:01 10:00:00')).toBeNull()
    expect(parseExifDateTime('2026:04:31 10:00:00')).toBeNull()
    expect(parseExifDateTime('2026:04:01 24:00:00')).toBeNull()
    expect(parseExifDateTime('2026-04-01 10:00:00')).toBeNull()
    expect(parseExifDateTime('2026:04:01 10:00:00+08:00')).toBeNull()
    expect(parseExifDateTime('0000:00:00 00:00:00')).toBeNull()
    expect(parseManualDate('2026-12-26')).toBe('2026-12-26')
    expect(parseManualDate('2026:12:26')).toBe('2026-12-26')
    expect(parseManualDate('2026-02-30')).toBeNull()
    expect(parseManualDate('26-12-26')).toBeNull()
  })

  it('reads real EXIF DateTimeOriginal and Orientation from JPEG only', () => {
    const valid = parseDateStampExif(makeExifJpeg({ date: '2026:12:26 10:00:00', orientation: 6 }))
    expect(valid).toMatchObject({
      format: 'jpeg',
      width: 64,
      height: 48,
      orientation: 6,
      hasExif: true,
      rawDate: '2026:12:26 10:00:00',
      dateStatus: 'valid',
      date: '2026-12-26',
      reason: null,
    })
    const missing = parseDateStampExif(makeExifJpeg({ date: null, orientation: 1 }))
    expect(missing).toMatchObject({ format: 'jpeg', dateStatus: 'missing', rawDate: null, date: null, reason: 'no-datetimeoriginal', orientation: 1 })
    const invalid = parseDateStampExif(makeExifJpeg({ date: '2026:02:30 10:00:00' }))
    expect(invalid).toMatchObject({ dateStatus: 'invalid', rawDate: '2026:02:30 10:00:00', date: null, reason: 'invalid-date-format-or-calendar' })
    const onlyIfd0 = parseDateStampExif(makeExifJpeg({ date: null, withDateTimeIfd0: '2026:12:26 10:00:00' }))
    expect(onlyIfd0).toMatchObject({ dateStatus: 'missing', rawDate: null })
    expect(parseDateStampExif(new Uint8Array([1, 2, 3]))).toMatchObject({ format: 'unsupported', dateStatus: 'missing', reason: 'not-jpeg' })
  })

  it('requires explicit manual fallback confirmation and never guesses a date', () => {
    const missing = parseDateStampExif(makeExifJpeg({ date: null }))
    const invalid = parseDateStampExif(makeExifJpeg({ date: '2026:02:30 10:00:00' }))
    const valid = parseDateStampExif(makeExifJpeg({ date: '2026:12:26 10:00:00', orientation: 3 }))
    expectCode(() => resolveDateStampDate(missing, DEFAULT_DATESTAMP_CONFIG), 'DATESTAMP-1008')
    expectCode(() => resolveDateStampDate(missing, { ...DEFAULT_DATESTAMP_CONFIG, manualDate: '2026-01-02', confirmManualDate: false }), 'DATESTAMP-1008')
    expectCode(() => resolveDateStampDate(missing, { ...DEFAULT_DATESTAMP_CONFIG, confirmManualDate: true }), 'DATESTAMP-1008')
    expectCode(() => resolveDateStampDate(invalid, { ...DEFAULT_DATESTAMP_CONFIG, manualDate: '2026-01-02', confirmManualDate: false }), 'DATESTAMP-1008')
    expect(resolveDateStampDate(missing, { ...DEFAULT_DATESTAMP_CONFIG, manualDate: '2026-01-02', confirmManualDate: true })).toEqual({
      shownDate: '2026-01-02',
      dateSource: 'manual-confirmed',
    })
    expect(resolveDateStampDate(invalid, { ...DEFAULT_DATESTAMP_CONFIG, manualDate: '2026-01-02', confirmManualDate: true })).toEqual({
      shownDate: '2026-01-02',
      dateSource: 'manual-confirmed',
    })
    expect(resolveDateStampDate(valid, { ...DEFAULT_DATESTAMP_CONFIG, manualDate: '2026-01-02', confirmManualDate: true })).toEqual({
      shownDate: '2026-12-26',
      dateSource: 'exif',
    })
  })

  it('normalizes and validates date-stamp config', () => {
    expect(normalizeDateStampConfig(undefined)).toEqual({ config: DEFAULT_DATESTAMP_CONFIG, warnings: [] })
    expect(normalizeDateStampConfig({ position: 'top-left', fontSize: '32', color: '#ABC', opacity: '70', quality: 80, manualDate: '2026:01:02', confirmManualDate: true })).toEqual({
      config: { position: 'top-left', fontSize: 32, color: '#aabbcc', opacity: 70, quality: 80, manualDate: '2026-01-02', confirmManualDate: true },
      warnings: [],
    })
    expect(
      normalizeDateStampConfig({ position: 'center', fontSize: 4, color: 'white', opacity: 0, quality: 20, manualDate: '2026-02-30', confirmManualDate: 'yes' }).warnings,
    ).toEqual([
      { field: 'position', reason: 'expected-known-position' },
      { field: 'fontSize', reason: 'expected-integer-8-128' },
      { field: 'color', reason: 'expected-hex-color' },
      { field: 'opacity', reason: 'expected-integer-10-100' },
      { field: 'quality', reason: 'expected-integer-50-100' },
      { field: 'manualDate', reason: 'expected-date-YYYY-MM-DD' },
      { field: 'confirmManualDate', reason: 'expected-boolean' },
    ])
    expect(parseDateStampConfig(undefined)).toEqual(DEFAULT_DATESTAMP_CONFIG)
    for (const bad of ['bad', { position: 'center' }, { fontSize: 7 }, { fontSize: 129 }, { color: 'white' }, { opacity: 5 }, { quality: 20 }, { manualDate: '2026-02-30' }, { confirmManualDate: 'yes' }]) {
      expectCode(() => parseDateStampConfig(bad), 'DATESTAMP-1001')
    }
  })
})

describe('date-stamp real pixel rendering', () => {
  function makeCanvas(width: number, height: number, rgba: [number, number, number, number]): Uint8Array {
    const data = new Uint8Array(width * height * 4)
    for (let offset = 0; offset < data.length; offset += 4) data.set(rgba, offset)
    return data
  }

  it('stamps date digits, outline and configured color/opacity into the requested corner', () => {
    const width = 160
    const height = 100
    const source = makeCanvas(width, height, [0, 0, 255, 255])
    const result = stampDateOnRgba(source, width, height, '2026-12-26', { position: 'bottom-right', fontSize: 30, color: '#ff0000', opacity: 100 })
    expect(Array.from(source)).toEqual(Array.from(makeCanvas(width, height, [0, 0, 255, 255])))
    expect(result.data.length).toBe(source.length)
    const { bbox, outlineRadius, glyphScale, spacing, stampedPixels, outlinePixels, changedPixels } = result.report
    expect(bbox.x + bbox.width).toBeGreaterThan(width / 2)
    expect(bbox.x).toBeLessThan(width / 2)
    expect(bbox.y + bbox.height).toBeGreaterThan(height / 2)
    expect(bbox.x + bbox.width).toBeLessThanOrEqual(width)
    expect(bbox.y + bbox.height).toBeLessThanOrEqual(height)
    expect(bbox.width).toBeGreaterThan(20)
    expect(bbox.height).toBeGreaterThan(2)
    expect(glyphScale).toBeGreaterThanOrEqual(1)
    expect(outlineRadius).toBeGreaterThanOrEqual(1)
    expect(spacing).toBe(1)
    expect(stampedPixels).toBeGreaterThan(0)
    expect(outlinePixels).toBeGreaterThan(0)
    expect(changedPixels).toBeGreaterThan(0)
    let redPixels = 0
    let blackPixels = 0
    for (let offset = 0; offset < result.data.length; offset += 4) {
      if (result.data[offset] === 255 && result.data[offset + 1] === 0 && result.data[offset + 2] === 0) redPixels += 1
      if (result.data[offset] < 20 && result.data[offset + 1] < 20 && result.data[offset + 2] < 100) blackPixels += 1
    }
    expect(redPixels).toBeGreaterThan(0)
    expect(blackPixels).toBeGreaterThan(0)
    const expand = outlineRadius * glyphScale
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const offset = (y * width + x) * 4
        if (result.data[offset] === 0 && result.data[offset + 1] === 0 && result.data[offset + 2] === 255) continue
        expect(x).toBeGreaterThanOrEqual(bbox.x - expand)
        expect(x).toBeLessThan(bbox.x + bbox.width + expand)
        expect(y).toBeGreaterThanOrEqual(bbox.y - expand)
        expect(y).toBeLessThan(bbox.y + bbox.height + expand)
      }
    }
  })

  it('supports all four positions, different dates, opacity and small but sufficient images', () => {
    const width = 160
    const height = 100
    const base = makeCanvas(width, height, [240, 240, 240, 255])
    const positions = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const
    for (const position of positions) {
      const result = stampDateOnRgba(base, width, height, '2026-12-26', { position, fontSize: 24, color: '#ffffff', opacity: 85 })
      expect(result.report.changedPixels).toBeGreaterThan(0)
      const { bbox } = result.report
      if (position.includes('left')) expect(bbox.x).toBeLessThan(width / 2)
      else expect(bbox.x + bbox.width).toBeGreaterThan(width / 2)
      if (position.includes('top')) expect(bbox.y).toBeLessThan(height / 2)
      else expect(bbox.y + bbox.height).toBeGreaterThan(height / 2)
    }
    const dateA = stampDateOnRgba(base, width, height, '2026-12-26', { position: 'bottom-right', fontSize: 24, opacity: 100 })
    const dateB = stampDateOnRgba(base, width, height, '2025-01-03', { position: 'bottom-right', fontSize: 24, opacity: 100 })
    expect(Array.from(dateA.data)).not.toEqual(Array.from(dateB.data))
    const half = stampDateOnRgba(makeCanvas(width, height, [0, 0, 0, 255]), width, height, '2026-12-26', { position: 'top-left', fontSize: 24, color: '#ffffff', opacity: 50 })
    const opaque = stampDateOnRgba(makeCanvas(width, height, [0, 0, 0, 255]), width, height, '2026-12-26', { position: 'top-left', fontSize: 24, color: '#ffffff', opacity: 100 })
    const maxOf = (data: Uint8Array) => {
      let max = 0
      for (let offset = 0; offset < data.length; offset += 4) max = Math.max(max, data[offset], data[offset + 1], data[offset + 2])
      return max
    }
    expect(maxOf(opaque.data)).toBe(255)
    expect(maxOf(half.data)).toBeLessThan(255)
    expect(maxOf(half.data)).toBeGreaterThanOrEqual(120)

    const tiny = stampDateOnRgba(makeCanvas(64, 48, [10, 20, 30, 255]), 64, 48, '2026-12-26', { fontSize: 24 })
    expect(tiny.report.changedPixels).toBeGreaterThan(0)
    expect(computeDateStampLayout(32, 24, '2026-12-26', { position: 'top-left', fontSize: 8 })).not.toBeNull()
    expect(computeDateStampLayout(20, 16, '2026-12-26', { position: 'top-left', fontSize: 8 })).toBeNull()
  })

  it('rejects tiny images, invalid text, invalid buffers and exposes semantics', () => {
    expect(DATESTAMP_SEMANTICS).toContain('DateTimeOriginal')
    expect(DATESTAMP_SEMANTICS).toContain('no timezone')
    expectCode(() => stampDateOnRgba(makeCanvas(20, 16, [0, 0, 0, 255]), 20, 16, '2026-12-26', {}), 'DATESTAMP-1004')
    expectCode(() => stampDateOnRgba(makeCanvas(80, 60, [0, 0, 0, 255]), 80, 60, '2026/12/26', {}), 'DATESTAMP-1001')
    expectCode(() => stampDateOnRgba(new Uint8Array(10), 80, 60, '2026-12-26', {}), 'DATESTAMP-1002')
    expectCode(() => stampDateOnRgba(makeCanvas(5000, 10, [0, 0, 0, 255]), 5000, 10, '2026-12-26', {}), 'DATESTAMP-1004')
  })

  it('applies EXIF orientation before stamping and preserves all pixels after metadata stripping dimensions', () => {
    const rgba = new Uint8ClampedArray([
      255, 0, 0, 255, 0, 255, 0, 255,
      0, 0, 255, 255, 255, 255, 255, 255,
    ])
    const oriented = applyOrientation(rgba, 2, 2, 6)
    expect(oriented.width).toBe(2)
    expect(oriented.height).toBe(2)
    expect(Array.from(oriented.data.slice(0, 4))).toEqual([0, 0, 255, 255])
    const jpeg = makeExifJpeg({ date: '2026:12:26 10:00:00', orientation: 6 })
    const meta = parseImageMetadata(jpeg)
    expect(meta.orientation).toBe(6)
    expect(meta.hasExif).toBe(true)
  })
})
