/**
 * ZIP packaging (G-02 / G-14 / D-24).
 *
 * Images are already compressed, so entries are **stored** (level 0): deflating a
 * PNG costs CPU and saves nothing. Archives use the shared store-only ZIP writer.
 *
 * Guards before zipping: entry count, total bytes, and file names — a crafted
 * name must never be able to escape the archive root.
 */

import type { EncodedFile } from '../tasks/executor'
import { MAX_BATCH_COUNT } from '../core/limits'
import { zipStore } from '../../../src/lib/zip-store'
import { sanitiseSegment } from './filename'

export const MAX_ZIP_BYTES = 300 * 1024 * 1024

export class ZipError extends Error {
  readonly code = 'COL-9001' as const

  constructor(message: string) {
    super(message)
    this.name = 'ZipError'
  }
}

export interface ZipEntry {
  name: string
  bytes: Uint8Array
}

/** Rejects traversal and absolute paths, then normalises the segment. */
export function safeEntryName(name: string): string {
  const normalised = name.replace(/\\/g, '/')
  if (normalised.startsWith('/') || /^[A-Za-z]:/.test(normalised)) {
    throw new ZipError(`absolute path in ZIP entry: ${name}`)
  }
  const segments = normalised.split('/').filter((segment) => segment !== '' && segment !== '.')
  if (segments.some((segment) => segment === '..')) {
    throw new ZipError(`path traversal in ZIP entry: ${name}`)
  }
  const safe = segments.map(sanitiseSegment).join('/')
  if (safe === '') throw new ZipError('empty ZIP entry name')
  return safe
}

export function assertZipBudget(files: Array<{ bytes: Uint8Array }>): void {
  if (files.length === 0) throw new ZipError('nothing to zip')
  if (files.length > MAX_BATCH_COUNT) {
    throw new ZipError(`too many files for one archive: ${files.length} > ${MAX_BATCH_COUNT}`)
  }
  const total = files.reduce((sum, file) => sum + file.bytes.byteLength, 0)
  if (total > MAX_ZIP_BYTES) {
    throw new ZipError(`archive would exceed ${MAX_ZIP_BYTES} bytes (got ${total})`)
  }
}

export interface ZipOptions {
  /** Injected for tests; defaults to the shared store-only ZIP writer. */
  zipImpl?: (entries: Record<string, Uint8Array>) => Promise<Uint8Array>
}

export async function createZip(
  files: Array<Pick<EncodedFile, 'name' | 'bytes'>>,
  options: ZipOptions = {},
): Promise<Uint8Array> {
  assertZipBudget(files)

  const entries: Record<string, Uint8Array> = {}
  for (const file of files) {
    const name = safeEntryName(file.name)
    if (entries[name]) throw new ZipError(`duplicate ZIP entry: ${name}`)
    entries[name] = file.bytes
  }

  const zipImpl =
    options.zipImpl ??
    ((input: Record<string, Uint8Array>) => Promise.resolve(zipStore(input)))
  return zipImpl(entries)
}

/** Deterministic archive name for a batch. */
export function zipFileName(prefix: string, date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${sanitiseSegment(prefix)}-${year}-${month}-${day}.zip`
}
