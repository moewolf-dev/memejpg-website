import { describe, expect, it } from 'vitest'

import {
  compareMetadataSummaries,
  DEFAULT_METADATA_COMPARE_CONFIG,
  normalizeMetadataCompareConfig,
  type MetadataSummary,
} from './metadata-compare'

const first: MetadataSummary = {
  format: 'jpeg',
  bytes: 1234,
  width: 64,
  height: 48,
  warnings: [],
  fields: [
    { key: 'format', value: 'jpeg' },
    { key: 'bytes', value: '1234' },
    { key: 'width', value: '64' },
    { key: 'height', value: '48' },
    { key: 'flag.exif', value: 'true' },
    { key: 'exif.IFD0.Make', value: 'TestCam' },
    { key: 'exif.EXIF.BodySerialNumber', value: 'SN-SECRET-123', sensitive: true },
    { key: 'exif.GPS.GPSLatitude', value: '39° 54′ 26″ N', sensitive: true },
    { key: 'gps.latitude', value: '39.907222', sensitive: true },
  ],
}

const second: MetadataSummary = {
  format: 'png',
  bytes: 1234,
  width: 64,
  height: 48,
  warnings: ['png-warning'],
  fields: [
    { key: 'format', value: 'png' },
    { key: 'bytes', value: '1234' },
    { key: 'width', value: '64' },
    { key: 'height', value: '48' },
    { key: 'flag.exif', value: 'false' },
    { key: 'exif.IFD0.Make', value: 'OtherCam' },
    { key: 'icc.description', value: 'sRGB' },
  ],
}

describe('metadata comparison', () => {
  it('normalizes config and never reveals sensitive values by default', () => {
    expect(normalizeMetadataCompareConfig(undefined)).toEqual({ config: DEFAULT_METADATA_COMPARE_CONFIG, warnings: [] })
    expect(normalizeMetadataCompareConfig({ revealSensitive: true })).toEqual({
      config: { revealSensitive: true },
      warnings: [],
    })
    expect(normalizeMetadataCompareConfig({ revealSensitive: 'yes' }).warnings).toEqual([
      { field: 'revealSensitive', reason: 'expected-boolean' },
    ])
    expect(normalizeMetadataCompareConfig([]).warnings).toEqual([{ field: 'config', reason: 'expected-object' }])

    const hidden = compareMetadataSummaries(first, second)
    expect(hidden.sensitiveHidden).toBe(true)
    expect(hidden.summary).toEqual({ total: 10, same: 3, different: 3, onlyA: 0, onlyB: 1, hidden: 3 })
    const sensitive = hidden.fields.filter((field) => field.sensitive)
    expect(sensitive).toHaveLength(3)
    for (const field of sensitive) {
      expect(field.status).toBe('hidden')
      expect(field.a).toBe('[hidden]')
      expect(field.b).toBeNull()
    }
    const serialized = JSON.stringify(hidden)
    expect(serialized).not.toContain('SN-SECRET')
    expect(serialized).not.toContain('39.907')
    expect(serialized).not.toContain('39°')

    const revealed = compareMetadataSummaries(first, second, { revealSensitive: true })
    expect(revealed.sensitiveHidden).toBe(false)
    expect(revealed.summary).toEqual({ total: 10, same: 3, different: 3, onlyA: 3, onlyB: 1, hidden: 0 })
    const serial = revealed.fields.find((field) => field.key === 'exif.EXIF.BodySerialNumber')
    expect(serial).toEqual({
      key: 'exif.EXIF.BodySerialNumber',
      sensitive: true,
      a: 'SN-SECRET-123',
      b: null,
      status: 'only-a',
    })
    expect(JSON.stringify(revealed)).toContain('39.907222')
  })

  it('classifies same, different, only-a and only-b fields in stable order', () => {
    const result = compareMetadataSummaries(first, second)
    expect(result.fields.map((field) => `${field.key}:${field.status}`)).toEqual([
      'format:different',
      'bytes:same',
      'width:same',
      'height:same',
      'flag.exif:different',
      'exif.IFD0.Make:different',
      'exif.EXIF.BodySerialNumber:hidden',
      'exif.GPS.GPSLatitude:hidden',
      'gps.latitude:hidden',
      'icc.description:only-b',
    ])
    expect(result.summary.total).toBe(10)
    expect(result.summary.onlyA).toBe(0)
  })

  it('marks sensitive fields present on both sides as hidden even when values are equal', () => {
    const equal = compareMetadataSummaries(first, first)
    expect(equal.summary.hidden).toBe(3)
    expect(equal.summary.different).toBe(0)
    expect(equal.summary.same).toBe(6)
  })
})
