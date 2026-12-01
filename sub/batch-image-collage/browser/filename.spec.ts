import { describe, expect, it } from 'vitest'

import {
  batchDirectorySegments,
  buildFileName,
  ensureUniqueName,
  extensionFor,
  sanitiseSegment,
} from './filename'

describe('sanitiseSegment', () => {
  it('replaces characters filesystems reject', () => {
    expect(sanitiseSegment('a/b\\c:d*e?f"g<h>i|j')).toBe('a-b-c-d-e-f-g-h-i-j')
    expect(sanitiseSegment('photo\nname')).toBe('photo-name')
  })

  it('collapses separators and trims edges', () => {
    expect(sanitiseSegment('  hello   world  ')).toBe('hello-world')
    expect(sanitiseSegment('--x--')).toBe('x')
    expect(sanitiseSegment('...')).toBe('untitled')
  })

  it('caps the length and never returns an empty segment', () => {
    expect(sanitiseSegment('a'.repeat(200))).toHaveLength(40)
    expect(sanitiseSegment('')).toBe('untitled')
  })
})

describe('buildFileName', () => {
  it('follows the documented pattern', () => {
    const name = buildFileName({
      presetId: 'ig-story',
      layoutId: 'nine-grid',
      sequence: 3,
      width: 1440,
      height: 2560,
      mime: 'image/png',
    })
    expect(name).toBe('ig-story-nine-grid-003-1440x2560.png')
  })

  it('omits the preset when the size is custom and keeps the prefix first', () => {
    const name = buildFileName({
      prefix: '2026-12-01',
      layoutId: 'heart',
      sequence: 1,
      width: 1080,
      height: 1080,
      mime: 'image/jpeg',
    })
    expect(name).toBe('2026-12-01-heart-001-1080x1080.jpg')
  })

  it('maps MIME types to extensions and defaults to png', () => {
    expect(extensionFor('image/webp')).toBe('webp')
    expect(extensionFor('image/jpeg')).toBe('jpg')
    expect(extensionFor('image/avif')).toBe('png')
  })

  it('sanitises every segment', () => {
    const name = buildFileName({
      presetId: 'a/b',
      layoutId: 'nine grid',
      sequence: 1,
      width: 10,
      height: 10,
      mime: 'image/png',
    })
    expect(name).toMatch(/^[^/\\:*?"<>|]+\.png$/)
    expect(name).toContain('nine-grid')
  })

  it('never starts with a dot (hidden files) and tolerates a bare layout id', () => {
    const name = buildFileName({ layoutId: '...', sequence: 1, width: 10, height: 10, mime: 'image/png' })
    expect(name.startsWith('.')).toBe(false)
    expect(name).not.toBe('.png')
  })

  it('never emits a zero or negative dimension', () => {
    const name = buildFileName({ layoutId: 'x', sequence: 0, width: 0, height: -5, mime: 'image/png' })
    expect(name).toContain('001')
    expect(name).toContain('1x1')
  })
})

describe('ensureUniqueName', () => {
  it('returns the original name when unused', () => {
    const used = new Set<string>()
    expect(ensureUniqueName('a.png', used)).toBe('a.png')
    expect(used.has('a.png')).toBe(true)
  })

  it('appends a counter before the extension', () => {
    const used = new Set<string>(['a.png'])
    expect(ensureUniqueName('a.png', used)).toBe('a-2.png')
    expect(ensureUniqueName('a.png', used)).toBe('a-3.png')
  })

  it('handles names without an extension', () => {
    const used = new Set<string>(['plain'])
    expect(ensureUniqueName('plain', used)).toBe('plain-2')
  })
})

describe('batchDirectorySegments', () => {
  it('creates MemeJPG-Collage/YYYY-MM-DD/<job>', () => {
    const date = new Date(2026, 11, 1)
    expect(batchDirectorySegments('job-42', date)).toEqual(['MemeJPG-Collage', '2026-12-01', 'job-42'])
  })

  it('zero-pads month and day and sanitises the job id', () => {
    const date = new Date(2026, 0, 5)
    expect(batchDirectorySegments('a/b c', date)).toEqual(['MemeJPG-Collage', '2026-01-05', 'a-b-c'])
  })
})
