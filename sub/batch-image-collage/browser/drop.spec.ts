import { describe, expect, it } from 'vitest'

import { collectDroppedFiles, shouldSkipEntry, type DroppedEntry } from './drop'

function fileEntry(name: string, size = 10): DroppedEntry {
  return {
    isFile: true,
    isDirectory: false,
    name,
    // Fixed timestamp: two File objects created across a millisecond boundary would
    // otherwise have different dedupe keys even though they represent the same drop item.
    file: (onSuccess) => onSuccess(new File(['x'.repeat(size)], name, { type: 'image/png', lastModified: 0 })),
  }
}

function dirEntry(name: string, children: DroppedEntry[]): DroppedEntry {
  return {
    isFile: false,
    isDirectory: true,
    name,
    createReader: () => {
      // Mimic the real API: the first call returns everything, the second is empty.
      let drained = false
      return {
        readEntries: (onSuccess) => {
          if (drained) return onSuccess([])
          drained = true
          onSuccess(children)
        },
      }
    },
  }
}

/** A DataTransfer stand-in carrying entries, like a directory drag. */
function dropWith(entries: DroppedEntry[], files: File[] = []) {
  return {
    files,
    items: entries.map((entry) => ({ kind: 'file', webkitGetAsEntry: () => entry })),
  }
}

describe('drag and drop collection (G-02)', () => {
  it('accepts a single dropped file', async () => {
    const files = await collectDroppedFiles(dropWith([fileEntry('a.png')]))
    expect(files.map((file) => file.name)).toEqual(['a.png'])
  })

  it('accepts several dropped files', async () => {
    const files = await collectDroppedFiles(dropWith([fileEntry('a.png'), fileEntry('b.jpg'), fileEntry('c.webp')]))
    expect(files).toHaveLength(3)
  })

  it('walks a directory, including nested folders', async () => {
    const tree = dirEntry('photos', [
      fileEntry('one.png'),
      dirEntry('trip', [fileEntry('two.png'), dirEntry('deep', [fileEntry('three.png')])]),
    ])
    const files = await collectDroppedFiles(dropWith([tree]))
    expect(files.map((file) => file.name)).toEqual(['one.png', 'two.png', 'three.png'])
  })

  it('skips hidden files and OS noise at any depth', async () => {
    const tree = dirEntry('photos', [fileEntry('.DS_Store'), fileEntry('Thumbs.db'), fileEntry('keep.jpg')])
    const files = await collectDroppedFiles(dropWith([tree]))
    expect(files.map((file) => file.name)).toEqual(['keep.jpg'])
    expect(shouldSkipEntry('.hidden')).toBe(true)
    expect(shouldSkipEntry('nested/.hidden')).toBe(true)
  })

  it('stops at the file cap', async () => {
    const many = Array.from({ length: 20 }, (_, index) => fileEntry(`f${index}.png`))
    const files = await collectDroppedFiles(dropWith([dirEntry('bulk', many)]), { maxFiles: 5, maxDepth: 4 })
    expect(files).toHaveLength(5)
  })

  it('stops descending at the depth limit', async () => {
    const tree = dirEntry('a', [dirEntry('b', [dirEntry('c', [fileEntry('deep.png')])])])
    const files = await collectDroppedFiles(dropWith([tree]), { maxFiles: 100, maxDepth: 2 })
    // Depth 0 = a, 1 = b, 2 = c: files inside c are not reached.
    expect(files).toEqual([])
  })

  it('does not add the same file twice in one drop', async () => {
    const entry = fileEntry('same.png')
    const files = await collectDroppedFiles(dropWith([entry, entry]))
    expect(files).toHaveLength(1)
  })

  it('falls back to dataTransfer.files when entries are unavailable', async () => {
    const files = [new File(['x'], 'direct.png'), new File(['y'], '.DS_Store')]
    const collected = await collectDroppedFiles({ files, items: null })
    expect(collected.map((file) => file.name)).toEqual(['direct.png'])
  })

  it('returns an empty list for an empty or missing drop', async () => {
    expect(await collectDroppedFiles(null)).toEqual([])
    expect(await collectDroppedFiles({ files: [], items: [] })).toEqual([])
  })
})
