import { describe, expect, it } from 'vitest'

import {
  buildRenamePlan,
  DEFAULT_EXIF_RENAME_CONFIG,
  MAX_RENAME_PREFIX,
  normalizeExifRenameConfig,
  normalizeExifOffset,
  parseExifDate,
  resolveRenameTime,
} from './exif-rename'
import type { MetadataTag } from './exif'

function tag(key: string, value: string, group: MetadataTag['group'] = 'EXIF'): MetadataTag {
  return { group, key, value }
}

describe('EXIF rename date resolution', () => {
  it('parses strict EXIF dates and rejects invalid calendar values', () => {
    expect(parseExifDate('2026:12:26 10:15:00')).toEqual({ date: '20261226', time: '101500', sortKey: 20261226101500 })
    expect(parseExifDate('2024:02:29 23:59:59')).toMatchObject({ date: '20240229', time: '235959' })
    expect(parseExifDate('2023:02:29 10:00:00')).toBeNull()
    expect(parseExifDate('2026:13:01 10:00:00')).toBeNull()
    expect(parseExifDate('2026:12:26 24:00:00')).toBeNull()
    expect(parseExifDate('not a date')).toBeNull()
    expect(parseExifDate('0000:00:00 00:00:00')).toBeNull()
  })

  it('normalizes offsets and honours the original → digitized → modified → mtime order', () => {
    expect(normalizeExifOffset('+08:00')).toBe('+0800')
    expect(normalizeExifOffset('-05:30')).toBe('-0530')
    expect(normalizeExifOffset('+15:00')).toBeNull()
    expect(normalizeExifOffset('bad')).toBeNull()

    const withOffset = resolveRenameTime(
      [tag('DateTimeOriginal', '2026:12:26 10:15:00'), tag('OffsetTimeOriginal', '+08:00')],
      0,
    )
    expect(withOffset).toEqual({
      source: 'exif-original',
      label: '20261226-101500+0800',
      timeZone: '+08:00',
      timeZoneKnown: true,
      sortKey: 20261226101500,
    })

    const withoutOffset = resolveRenameTime([tag('DateTimeOriginal', '2026:12:26 10:15:00')], 0)
    expect(withoutOffset).toMatchObject({
      source: 'exif-original',
      label: '20261226-101500-local',
      timeZone: null,
      timeZoneKnown: false,
    })

    const digitized = resolveRenameTime(
      [
        tag('DateTimeOriginal', 'bad-date'),
        tag('DateTimeDigitized', '2026:01:02 03:04:05'),
        tag('OffsetTimeDigitized', '-0500'),
      ],
      0,
    )
    expect(digitized).toMatchObject({
      source: 'exif-digitized',
      label: '20260102-030405-digitized-0500',
      timeZone: '-05:00',
      timeZoneKnown: true,
    })

    const modified = resolveRenameTime([tag('DateTime', '2026:01:02 03:04:05', 'IFD0')], 0)
    expect(modified).toMatchObject({ source: 'exif-modified', label: '20260102-030405-modified-local' })

    // Local-constructed mtime keeps the fallback formatting deterministic in every test TZ.
    const local = new Date(2026, 0, 2, 3, 4, 5).getTime()
    const fallback = resolveRenameTime([], local)
    expect(fallback).toMatchObject({ source: 'file-mtime', label: 'mtime-20260102-030405', timeZone: null, timeZoneKnown: false })
  })
})

describe('EXIF rename planning', () => {
  it('normalizes prefix and keep-name options with warnings', () => {
    expect(normalizeExifRenameConfig(undefined)).toEqual({ config: DEFAULT_EXIF_RENAME_CONFIG, warnings: [] })
    const sanitized = normalizeExifRenameConfig({ prefix: 'a/b:c', includeOriginalName: 'yes' })
    expect(sanitized.config).toEqual({ prefix: 'a_b_c', includeOriginalName: true })
    expect(sanitized.warnings).toEqual([
      { field: 'prefix', reason: 'sanitized' },
      { field: 'includeOriginalName', reason: 'expected-boolean' },
    ])
    const clamped = normalizeExifRenameConfig({ prefix: 'x'.repeat(MAYBE_LONG) })
    expect(clamped.config.prefix).toHaveLength(MAX_RENAME_PREFIX)
    expect(clamped.warnings).toEqual([{ field: 'prefix', reason: `clamped-${MAX_RENAME_PREFIX}` }])
    expect(normalizeExifRenameConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
  })

  it('sorts deterministically, sanitizes names and resolves collisions with -2/-3 suffixes', () => {
    const local = new Date(2026, 0, 2, 3, 4, 5).getTime()
    const plan = buildRenamePlan([
      { name: 'b.jpg', lastModified: 0, tags: [tag('DateTimeOriginal', '2026:12:26 10:15:00')] },
      { name: 'a.jpg', lastModified: 0, tags: [tag('DateTimeOriginal', '2026:12:26 10:15:00')] },
      { name: '../evil?.jpeg', lastModified: local, tags: [] },
    ], { prefix: 'trip', includeOriginalName: true })
    expect(plan.entries.map((entry) => entry.targetName)).toEqual([
      'trip-mtime-20260102-030405-__evil_.jpeg',
      'trip-20261226-101500-local-a.jpg',
      'trip-20261226-101500-local-b.jpg',
    ])
    const collisions = buildRenamePlan([
      { name: 'dup.jpg', lastModified: 0, tags: [tag('DateTimeOriginal', '2026:12:26 10:15:00')] },
      { name: 'dup.jpg', lastModified: 0, tags: [tag('DateTimeOriginal', '2026:12:26 10:15:00')] },
      { name: 'DUP.JPG', lastModified: 0, tags: [tag('DateTimeOriginal', '2026:12:26 10:15:00')] },
    ], { prefix: '', includeOriginalName: false })
    expect(collisions.entries.map((entry) => entry.targetName)).toEqual([
      '20261226-101500-local.jpg',
      '20261226-101500-local-2.jpg',
      '20261226-101500-local-3.jpg',
    ])
  })
})

const MAYBE_LONG = 40
