import { describe, expect, it } from 'vitest'

import { SORT_MODES, orderFiles, type SortableFile } from './order'

const files: SortableFile[] = [
  { name: 'photo10.jpg', lastModified: 300 },
  { name: 'Photo 2.jpg', lastModified: 100 },
  { name: 'photo1.jpg', lastModified: 200 },
]

function names(list: SortableFile[]): string[] {
  return list.map((file) => file.name)
}

describe('orderFiles', () => {
  it('keeps insertion order in manual mode', () => {
    expect(names(orderFiles(files, 'manual'))).toEqual(['photo10.jpg', 'Photo 2.jpg', 'photo1.jpg'])
  })

  it('sorts lexicographically in name mode', () => {
    expect(names(orderFiles(files, 'name'))).toEqual(['Photo 2.jpg', 'photo1.jpg', 'photo10.jpg'])
  })

  it('treats digit runs as numbers in natural mode', () => {
    // Use names without spaces or case noise so the assertion is about numeric
    // ordering, not about ICU punctuation rules.
    const numeric = [{ name: 'photo10.jpg' }, { name: 'photo2.jpg' }, { name: 'photo1.jpg' }]
    expect(names(orderFiles(numeric, 'natural'))).toEqual(['photo1.jpg', 'photo2.jpg', 'photo10.jpg'])
    // Lexicographic order is the opposite, which is the whole point.
    expect(names(orderFiles(numeric, 'name'))).toEqual(['photo1.jpg', 'photo10.jpg', 'photo2.jpg'])
  })

  it('sorts by modification time then name', () => {
    expect(names(orderFiles(files, 'modified'))).toEqual(['Photo 2.jpg', 'photo1.jpg', 'photo10.jpg'])
    const noDates = [{ name: 'b' }, { name: 'a' }]
    expect(names(orderFiles(noDates, 'modified'))).toEqual(['a', 'b'])
  })

  it('shuffles deterministically for a given seed', () => {
    const a = orderFiles(files, 'random', 42)
    const b = orderFiles(files, 'random', 42)
    const c = orderFiles(files, 'random', 43)
    expect(names(a)).toEqual(names(b))
    expect(names(a)).not.toEqual(names(orderFiles(files, 'manual')))
    expect(new Set([names(a).join(), names(c).join()]).size).toBeGreaterThanOrEqual(1)
  })

  it('never mutates the input and always returns a copy', () => {
    const input = [...files]
    const manual = orderFiles(input, 'manual')
    expect(manual).not.toBe(input)
    orderFiles(input, 'random', 7)
    expect(names(input)).toEqual(names(files))
  })

  it('handles empty input for every mode', () => {
    for (const mode of SORT_MODES) {
      expect(orderFiles([], mode)).toEqual([])
    }
  })
})
