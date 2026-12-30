import { ToolkitError as E } from './errors'

export const MAX_DEDUPE_FILES = 20
export const MAX_DEDUPE_FILE_BYTES = 64 * 1024 * 1024
export const MAX_DEDUPE_TOTAL_BYTES = 300 * 1024 * 1024
export const DEDUPE_CHUNK_BYTES = 64 * 1024

export interface DigestEnvironment {
  digest: (algorithm: string, data: BufferSource) => Promise<ArrayBuffer>
}

export interface DedupeSource {
  id: string
  name: string
  size: number
  readBytes: () => Promise<Uint8Array>
  readChunk: (offset: number, length: number) => Promise<Uint8Array>
}

export interface DedupeOptions {
  subtle?: DigestEnvironment
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface DedupeFile {
  id: string
  index: number
  name: string
  bytes: number
  sha256: string
  role: 'unique' | 'original' | 'duplicate'
  groupId: string | null
  memberIndex: number | null
}

export interface DedupeGroup {
  groupId: string
  sha256: string
  bytes: number
  count: number
  savedBytes: number
  members: Array<{ id: string; index: number; name: string; bytes: number }>
}

export interface DedupeReport {
  tool: 'sha256-dedupe'
  version: '1.0'
  algorithm: 'SHA-256'
  byteEquality: 'chunked-exact-bytes'
  notice: string
  files: DedupeFile[]
  duplicateGroups: DedupeGroup[]
  summary: {
    totalFiles: number
    totalBytes: number
    uniqueContents: number
    duplicateGroups: number
    duplicateFiles: number
    savedBytes: number
    savedFormula: string
  }
}

/** Native WebCrypto SHA-256 only; never falls back to FNV or another digest. */
export async function sha256Hex(bytes: Uint8Array, subtle: DigestEnvironment | undefined = globalThis.crypto?.subtle): Promise<string> {
  if (!subtle || typeof subtle.digest !== 'function') throw new E('SHA256-1002', 'SHA-256 unavailable')
  let digest: ArrayBuffer
  try {
    digest = await subtle.digest('SHA-256', bytes as unknown as BufferSource)
  } catch {
    throw new E('SHA256-1002', 'SHA-256 failed')
  }
  const hex = '0123456789abcdef'
  let out = ''
  for (const byte of new Uint8Array(digest)) out += hex[byte >> 4] + hex[byte & 15]
  return out
}

type DedupeClass = { source: DedupeSource; members: DedupeFile[] }

/**
 * Exact raw-byte dedupe: size + SHA-256 index, then chunked raw-byte equality
 * against candidate contents before grouping. Selection order and local ids
 * are preserved; files are never decoded, rewritten, deleted or re-encoded.
 */
export async function sha256DedupeSources(sources: DedupeSource[], options: DedupeOptions = {}): Promise<DedupeReport> {
  if (!Array.isArray(sources)) throw new E('SHA256-1001', 'invalid source')
  if (!sources.length) throw new E('SHA256-1006', 'no files')
  if (sources.length > MAX_DEDUPE_FILES) throw new E('SHA256-1004', 'limit exceeded')
  const subtle = options.subtle ?? globalThis.crypto?.subtle
  if (!subtle || typeof subtle.digest !== 'function') throw new E('SHA256-1002', 'SHA-256 unavailable')
  const wait = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('SHA256-9001', 'cancelled')
  }
  const tick = async () => {
    check()
    await wait()
    check()
  }
  const ids = new Set<string>()
  let totalBytes = 0
  for (const source of sources) {
    if (!source || typeof source.id !== 'string' || !source.id || ids.has(source.id) || typeof source.name !== 'string' || !Number.isInteger(source.size) || source.size < 0) throw new E('SHA256-1001', 'invalid source')
    if (source.size > MAX_DEDUPE_FILE_BYTES) throw new E('SHA256-1004', 'limit exceeded')
    ids.add(source.id)
    totalBytes += source.size
  }
  if (totalBytes > MAX_DEDUPE_TOTAL_BYTES) throw new E('SHA256-1004', 'limit exceeded')
  const buckets = new Map<string, DedupeClass[]>()
  const classes: DedupeClass[] = []
  const files: DedupeFile[] = []
  for (let index = 0; index < sources.length; index += 1) {
    await tick()
    const source = sources[index]
    const bytes = await source.readBytes()
    check()
    if (bytes.length !== source.size) throw new E('SHA256-1001', 'invalid source')
    const sha256 = await sha256Hex(bytes, subtle)
    check()
    await tick()
    const key = `${source.size}:${sha256}`
    const bucket = buckets.get(key) ?? []
    let target: DedupeClass | undefined
    for (const candidate of bucket) {
      let same = true
      for (let offset = 0; same && offset < source.size; offset += DEDUPE_CHUNK_BYTES) {
        await tick()
        const length = Math.min(DEDUPE_CHUNK_BYTES, source.size - offset)
        const other = await candidate.source.readChunk(offset, length)
        if (other.length !== length) throw new E('SHA256-1001', 'invalid source')
        for (let i = 0; i < length; i += 1) {
          if (bytes[offset + i] !== other[i]) {
            same = false
            break
          }
        }
      }
      if (same) {
        target = candidate
        break
      }
    }
    if (!target) {
      target = { source, members: [] }
      bucket.push(target)
      buckets.set(key, bucket)
      classes.push(target)
    }
    const record: DedupeFile = { id: source.id, index: index + 1, name: source.name, bytes: source.size, sha256, role: 'unique', groupId: null, memberIndex: null }
    target.members.push(record)
    files.push(record)
  }
  const duplicateGroups: DedupeGroup[] = []
  let savedBytes = 0
  for (const cls of classes) {
    if (cls.members.length < 2) continue
    const groupId = `g${duplicateGroups.length + 1}`
    const bytes = cls.members[0].bytes
    const saved = (cls.members.length - 1) * bytes
    savedBytes += saved
    cls.members.forEach((member, memberIndex) => {
      member.role = memberIndex === 0 ? 'original' : 'duplicate'
      member.groupId = groupId
      member.memberIndex = memberIndex + 1
    })
    duplicateGroups.push({
      groupId,
      sha256: cls.members[0].sha256,
      bytes,
      count: cls.members.length,
      savedBytes: saved,
      members: cls.members.map((member) => ({ id: member.id, index: member.index, name: member.name, bytes: member.bytes })),
    })
  }
  return {
    tool: 'sha256-dedupe',
    version: '1.0',
    algorithm: 'SHA-256',
    byteEquality: 'chunked-exact-bytes',
    notice: 'Raw bytes only; not visual similarity. Sources are never modified or deleted.',
    files,
    duplicateGroups,
    summary: {
      totalFiles: files.length,
      totalBytes,
      uniqueContents: classes.length,
      duplicateGroups: duplicateGroups.length,
      duplicateFiles: files.length - classes.length,
      savedBytes,
      savedFormula: 'sum((count-1)*bytes) over duplicateGroups',
    },
  }
}

export function dedupeJson(report: DedupeReport): string {
  return JSON.stringify(report, null, 2)
}

function csvCell(value: string | number | null | undefined): string {
  let text = value === null || value === undefined ? '' : String(value)
  // Guard ASCII and full-width spreadsheet formula prefixes, including after
  // leading whitespace/newlines, without changing the original report name.
  if (/^(?:[\t\r]|\s*[=+\-@＝＋－＠−])/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function dedupeCsv(report: DedupeReport): string {
  const groups = new Map(report.duplicateGroups.map((group) => [group.groupId, group]))
  const lines = ['role,group_id,member_index,selection_index,file_id,name,bytes,sha256,group_count,group_saved_bytes']
  for (const file of report.files) {
    const group = file.groupId ? groups.get(file.groupId) : undefined
    lines.push(
      [file.role, file.groupId, file.memberIndex, file.index, file.id, file.name, file.bytes, file.sha256, group?.count ?? 1, group?.savedBytes ?? 0]
        .map(csvCell)
        .join(','),
    )
  }
  return `${lines.join('\n')}\n`
}
