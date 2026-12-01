/**
 * Turning chosen files into candidates (C-01 / C-02 / C-13).
 *
 * Reads only a header slice per file, so adding 300 photos does not decode or
 * hash hundreds of megabytes. Dimensions stay unknown on purpose: the decoder
 * already sizes output per slot, and resolving them here would mean decoding
 * every file twice.
 */

import { classifyFile, type InputFormat, type SupportLevel } from '../core/formats'
import { isNoiseFileName, type InputCandidate } from '../core/input-plan'
import { classifyCandidate } from '../core/input-notices'
import { contentHash } from './hash'

export const HEAD_BYTES = 8192
const HASH_PREFIX_BYTES = 1024 * 1024

export interface RejectedFile {
  name: string
  reason: 'noise' | 'unsupported' | 'unreadable' | 'empty' | 'over-file-limit' | 'over-byte-limit'
  format?: InputFormat
}

export interface InspectResult {
  candidates: InputCandidate[]
  rejected: RejectedFile[]
  /** Head bytes per candidate id, reused later for EXIF orientation. */
  headers: Map<string, Uint8Array>
}

async function readSlice(file: Blob, length: number): Promise<Uint8Array> {
  const slice = file.slice(0, length)
  return new Uint8Array(await slice.arrayBuffer())
}

export async function inspectFiles(files: File[]): Promise<InspectResult> {
  const candidates: InputCandidate[] = []
  const rejected: RejectedFile[] = []
  const headers = new Map<string, Uint8Array>()

  for (const [index, file] of files.entries()) {
    if (isNoiseFileName(file.name)) {
      rejected.push({ name: file.name, reason: 'noise' })
      continue
    }

    const preliminary = classifyCandidate({ name: file.name, size: file.size }, { acceptedCount: candidates.length })
    if (!preliminary.ok && preliminary.notice) {
      const code = preliminary.notice.code
      if (code === 'empty' || code === 'over-file-limit' || code === 'over-byte-limit') {
        rejected.push({ name: file.name, reason: code })
        continue
      }
    }

    let head: Uint8Array
    try {
      head = await readSlice(file, HEAD_BYTES)
    } catch {
      rejected.push({ name: file.name, reason: 'unreadable' })
      continue
    }

    const classification = classifyFile({ name: file.name, mimeType: file.type, head })
    if (classification.level === 'L2' || classification.level === 'L3') {
      rejected.push({ name: file.name, reason: 'unsupported', format: classification.format })
      continue
    }

    const id = `f${index}`
    // Content identity = size + hash of a bounded prefix. Two files that share a
    // size and a 1 MiB prefix are treated as the same picture (C-13).
    const prefix = file.size > HASH_PREFIX_BYTES ? await readSlice(file, HASH_PREFIX_BYTES) : await readWhole(file)
    const hash = `${file.size}:${await contentHash(prefix)}`

    headers.set(id, head)
    candidates.push({
      id,
      name: file.name,
      size: file.size,
      format: classification.format,
      level: classification.level as SupportLevel,
      hash,
    })
  }

  return { candidates, rejected, headers }
}

async function readWhole(file: Blob): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer())
}

/**
 * Builds the decoder source map.
 *
 * Candidate ids are `f<index>` into the file list, so mapping by id is exact even
 * when two files in different folders share a name. Name lookup remains as a
 * fallback for ids from another source (e.g. automation).
 */
export function buildSources(
  files: File[],
  candidates: InputCandidate[],
  headers: Map<string, Uint8Array>,
): Map<string, { id: string; blob: Blob; bytes?: Uint8Array; format: InputFormat; name: string }> {
  const byName = new Map<string, File>()
  for (const file of files) if (!byName.has(file.name)) byName.set(file.name, file)

  const sources = new Map<string, { id: string; blob: Blob; bytes?: Uint8Array; format: InputFormat; name: string }>()
  for (const candidate of candidates) {
    const indexMatch = /^f(\d+)$/.exec(candidate.id)
    const byIndex = indexMatch ? files[Number(indexMatch[1])] : undefined
    const file = byIndex ?? byName.get(candidate.name)
    if (!file) continue
    sources.set(candidate.id, {
      id: candidate.id,
      blob: file,
      bytes: headers.get(candidate.id),
      format: candidate.format,
      name: candidate.name,
    })
  }
  return sources
}
