/**
 * Output delivery (G-02 / G-03 / G-09 / G-12).
 *
 * Two paths:
 * - File System Access: create `MemeJPG-Collage/YYYY-MM-DD/<jobId>/` under a
 *   user-picked directory and write each file into it;
 * - download: anchor-click fallback for every other browser.
 *
 * Permission failures are translated into stable codes so the UI can offer
 * "pick the folder again" instead of a generic failure.
 */

import type { ErrorCode } from '../data/error-codes'
import type { EncodedFile } from '../tasks/executor'
import { batchDirectorySegments, sanitiseSegment } from './filename'

export type PermissionStateLike = 'granted' | 'denied' | 'prompt'

export interface WritableLike {
  write(data: Uint8Array | Blob): Promise<void>
  close(): Promise<void>
  abort?: () => Promise<void>
}

export interface FileHandleLike {
  name?: string
  createWritable(options?: { keepExistingData?: boolean }): Promise<WritableLike>
}

export interface DirectoryHandleLike {
  name?: string
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<DirectoryHandleLike>
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FileHandleLike>
  queryPermission?(descriptor: { mode: 'readwrite' }): Promise<PermissionStateLike>
  requestPermission?(descriptor: { mode: 'readwrite' }): Promise<PermissionStateLike>
}

export class WriteError extends Error {
  readonly code: ErrorCode

  constructor(code: ErrorCode, message: string) {
    super(message)
    this.name = 'WriteError'
    this.code = code
  }
}

/** Verifies (and when allowed, requests) read-write permission on a directory. */
export async function ensureWritePermission(directory: DirectoryHandleLike): Promise<void> {
  if (!directory.queryPermission) return

  const state = await directory.queryPermission({ mode: 'readwrite' })
  if (state === 'granted') return
  if (state === 'denied') throw new WriteError('COL-3001', 'directory permission denied')

  if (!directory.requestPermission) {
    throw new WriteError('COL-3003', 'permission prompt unavailable without a user gesture')
  }
  const granted = await directory.requestPermission({ mode: 'readwrite' })
  if (granted !== 'granted') throw new WriteError('COL-3001', 'directory permission denied')
}

export async function ensureDirectoryPath(
  root: DirectoryHandleLike,
  segments: string[],
): Promise<DirectoryHandleLike> {
  let current = root
  for (const segment of segments) {
    if (segment === '' || segment === '.' || segment === '..') {
      throw new WriteError('COL-3002', `invalid directory segment: ${segment}`)
    }
    current = await current.getDirectoryHandle(segment, { create: true })
  }
  return current
}

/**
 * Writes one file into the batch directory. Returns the segment path so the UI
 * can tell the user where the file landed.
 */
export async function writeFileToDirectory(
  root: DirectoryHandleLike,
  segments: string[],
  file: EncodedFile,
): Promise<string[]> {
  await ensureWritePermission(root)
  const directory = await ensureDirectoryPath(root, segments)

  try {
    const handle = await directory.getFileHandle(sanitiseSegment(file.name), { create: true })
    const writable = await handle.createWritable()
    try {
      await writable.write(file.bytes)
      await writable.close()
    } catch (error) {
      // Abort so a partially written file is not left behind.
      await writable.abort?.().catch(() => undefined)
      throw error
    }
  } catch (error) {
    throw translateWriteError(error)
  }

  return [...segments, file.name]
}

function translateWriteError(error: unknown): WriteError {
  if (error instanceof WriteError) return error
  const name = typeof error === 'object' && error && 'name' in error ? String((error as { name: unknown }).name) : ''
  const message = error instanceof Error ? error.message : String(error)

  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return new WriteError('COL-3001', message)
    case 'NotFoundError':
      return new WriteError('COL-3002', message)
    case 'InvalidStateError':
      return new WriteError('COL-3003', message)
    default:
      return new WriteError('COL-9001', message)
  }
}

export interface WriterAdapters {
  /** Always available: blob URL + anchor click. */
  download(file: EncodedFile): Promise<void>
  /** Present only when the user picked a directory. */
  directory?: DirectoryHandleLike
  jobId?: string
  /** Injectable clock so directory names are testable. */
  now?: () => Date
}

export interface WrittenResult {
  name: string
  /** 'download' or the directory segments used. */
  location: string[]
}

export function createWriter(adapters: WriterAdapters): (file: EncodedFile) => Promise<WrittenResult> {
  return async function write(file: EncodedFile): Promise<WrittenResult> {
    if (adapters.directory) {
      const segments = batchDirectorySegments(adapters.jobId ?? 'job', (adapters.now ?? (() => new Date()))())
      const location = await writeFileToDirectory(adapters.directory, segments, file)
      return { name: file.name, location }
    }

    await adapters.download(file)
    return { name: file.name, location: ['download'] }
  }
}
