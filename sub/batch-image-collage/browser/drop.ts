/**
 * Drag-and-drop file collection (C-input / G-02).
 *
 * A drop can carry plain files or whole directories. `DataTransfer.files` flattens
 * directories away (and on some engines omits them entirely), so the entries API is
 * the only way to honour "drag a folder here" — which the empty state has always
 * promised.
 *
 * The traversal lives here rather than in the component so the depth, count and
 * noise rules can be unit-tested without a browser.
 */

import { isNoiseFileName } from '../core/input-plan'

/** Minimal shape of `FileSystemEntry`, so tests can supply plain objects. */
export interface DroppedEntry {
  isFile: boolean
  isDirectory: boolean
  name: string
  file?: (onSuccess: (file: File) => void, onError?: (error: unknown) => void) => void
  createReader?: () => {
    readEntries: (onSuccess: (entries: DroppedEntry[]) => void, onError?: (error: unknown) => void) => void
  }
}

export interface DropLimits {
  /** Hard stop, matching the tool's file cap. */
  maxFiles: number
  maxDepth: number
}

export const DEFAULT_DROP_LIMITS: DropLimits = { maxFiles: 300, maxDepth: 8 }

/** Hidden files and OS noise are skipped, exactly like the folder picker does. */
export function shouldSkipEntry(name: string): boolean {
  const base = name.split('/').pop() ?? name
  if (base.startsWith('.')) return true
  return isNoiseFileName(base)
}

function readFile(entry: DroppedEntry): Promise<File | null> {
  return new Promise((resolve) => {
    if (typeof entry.file !== 'function') return resolve(null)
    try {
      entry.file(
        (file) => resolve(file),
        () => resolve(null),
      )
    } catch {
      resolve(null)
    }
  })
}

function readDirectory(entry: DroppedEntry): Promise<DroppedEntry[]> {
  return new Promise((resolve) => {
    const reader = entry.createReader?.()
    if (!reader) return resolve([])
    const collected: DroppedEntry[] = []
    // `readEntries` returns at most ~100 entries per call and signals completion with
    // an empty batch, so it must be drained in a loop.
    const next = () => {
      try {
        reader.readEntries(
          (entries) => {
            if (entries.length === 0) return resolve(collected)
            collected.push(...entries)
            next()
          },
          () => resolve(collected),
        )
      } catch {
        resolve(collected)
      }
    }
    next()
  })
}

async function walk(entry: DroppedEntry, depth: number, limits: DropLimits, out: File[], seen: Set<string>): Promise<void> {
  if (out.length >= limits.maxFiles) return
  if (shouldSkipEntry(entry.name)) return

  if (entry.isFile) {
    const file = await readFile(entry)
    if (!file) return
    // Two drops of the same folder should not add the same file twice.
    const key = `${file.name}:${file.size}:${file.lastModified}`
    if (seen.has(key)) return
    seen.add(key)
    out.push(file)
    return
  }

  if (entry.isDirectory && depth < limits.maxDepth) {
    const children = await readDirectory(entry)
    for (const child of children) {
      await walk(child, depth + 1, limits, out, seen)
      if (out.length >= limits.maxFiles) return
    }
  }
}

/**
 * Collects every image-level file from a drop, following directories when the
 * browser exposes entries. Falls back to `files` when it does not.
 */
export async function collectDroppedFiles(
  dataTransfer: { files?: FileList | File[] | null; items?: ArrayLike<unknown> | null } | null,
  limits: DropLimits = DEFAULT_DROP_LIMITS,
): Promise<File[]> {
  if (!dataTransfer) return []

  const out: File[] = []
  const seen = new Set<string>()
  const items = dataTransfer.items ? Array.from(dataTransfer.items as ArrayLike<unknown>) : []

  const entries: DroppedEntry[] = []
  for (const item of items) {
    const candidate = item as { webkitGetAsEntry?: () => DroppedEntry | null; kind?: string; getAsFile?: () => File | null }
    if (candidate.kind !== undefined && candidate.kind !== 'file') continue
    const entry = typeof candidate.webkitGetAsEntry === 'function' ? candidate.webkitGetAsEntry() : null
    if (entry) entries.push(entry)
    else {
      const file = typeof candidate.getAsFile === 'function' ? candidate.getAsFile() : null
      if (file) out.push(file)
    }
  }

  if (entries.length > 0) {
    for (const entry of entries) {
      await walk(entry, 0, limits, out, seen)
      if (out.length >= limits.maxFiles) break
    }
    if (out.length > 0) return out.slice(0, limits.maxFiles)
  }

  // Fallback: Safari exposes no entries for some drags, and synthetic drops in tests
  // only fill `files`.
  const files = dataTransfer.files ? Array.from(dataTransfer.files as ArrayLike<File>) : []
  return files.filter((file) => !shouldSkipEntry(file.name)).slice(0, limits.maxFiles)
}
