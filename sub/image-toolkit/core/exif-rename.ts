import type { ConfigWarning, MetadataTag } from './exif'

export interface ExifRenameConfig {
  prefix: string
  includeOriginalName: boolean
}

export const DEFAULT_EXIF_RENAME_CONFIG: ExifRenameConfig = { prefix: '', includeOriginalName: true }
export const MAX_RENAME_PREFIX = 32
export const MAX_RENAME_BASE = 80

export type RenameTimeSource = 'exif-original' | 'exif-digitized' | 'exif-modified' | 'file-mtime'

export interface RenamePlanInput {
  name: string
  lastModified: number
  tags: MetadataTag[]
}

export interface RenamePlanEntry {
  originalName: string
  targetName: string
  source: RenameTimeSource
  timeZone: string | null
  timeZoneKnown: boolean
  inputIndex: number
}

export interface RenamePlanResult {
  entries: RenamePlanEntry[]
}

function sanitizeSegment(value: string): string {
  return value
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_')
    .replace(/^\.+/, '_')
    .trim()
}

export function normalizeExifRenameConfig(
  input: unknown,
  base: ExifRenameConfig = DEFAULT_EXIF_RENAME_CONFIG,
): { config: ExifRenameConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.prefix !== undefined) {
    if (typeof patch.prefix !== 'string') {
      warnings.push({ field: 'prefix', reason: 'expected-string' })
    } else {
      const cleaned = sanitizeSegment(patch.prefix.trim())
      const clamped = cleaned.slice(0, MAX_RENAME_PREFIX).replace(/[-. ]+$/, '')
      if (cleaned !== patch.prefix.trim()) warnings.push({ field: 'prefix', reason: 'sanitized' })
      else if (cleaned.length > MAX_RENAME_PREFIX) warnings.push({ field: 'prefix', reason: `clamped-${MAX_RENAME_PREFIX}` })
      config.prefix = clamped
    }
  }
  if (patch.includeOriginalName !== undefined) {
    if (typeof patch.includeOriginalName === 'boolean') config.includeOriginalName = patch.includeOriginalName
    else warnings.push({ field: 'includeOriginalName', reason: 'expected-boolean' })
  }
  return { config, warnings }
}

export interface ParsedExifDate {
  date: string
  time: string
  sortKey: number
}

/** Parses strict EXIF `YYYY:MM:DD HH:MM:SS` with real calendar validation; rejects invalid dates. */
export function parseExifDate(value: string): ParsedExifDate | null {
  const match = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})(?:\.\d+)?$/.exec(value.trim())
  if (!match) return null
  const [year, month, day, hour, minute, second] = match.slice(1).map(Number)
  if (year < 1900 || year > 2100 || hour > 23 || minute > 59 || second > 59) return null
  const check = new Date(Date.UTC(year, month - 1, day))
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null
  const pad = (value: number) => String(value).padStart(2, '0')
  const date = `${year}${pad(month)}${pad(day)}`
  const time = `${pad(hour)}${pad(minute)}${pad(second)}`
  return { date, time, sortKey: Number(`${date}${time}`) }
}

/** Accepts EXIF offsets like `+08:00`/`-0500`; returns compact `+0800`/`-0500` or null. */
export function normalizeExifOffset(value: string | null | undefined): string | null {
  if (!value) return null
  const match = /^([+-])(\d{2}):?(\d{2})$/.exec(value.trim())
  if (!match) return null
  const hours = Number(match[2])
  const minutes = Number(match[3])
  if (hours > 14 || minutes > 59) return null
  return `${match[1]}${match[2]}${match[3]}`
}

function tagValue(tags: MetadataTag[], key: string): string | null {
  const found = tags.find((tag) => tag.key === key)
  return found ? found.value : null
}

const SOURCES: Array<{ source: RenameTimeSource; dateTag: string; offsetTag: string }> = [
  { source: 'exif-original', dateTag: 'DateTimeOriginal', offsetTag: 'OffsetTimeOriginal' },
  { source: 'exif-digitized', dateTag: 'DateTimeDigitized', offsetTag: 'OffsetTimeDigitized' },
  { source: 'exif-modified', dateTag: 'DateTime', offsetTag: 'OffsetTime' },
]

export interface ResolvedRenameTime {
  source: RenameTimeSource
  label: string
  timeZone: string | null
  timeZoneKnown: boolean
  sortKey: number
}

/**
 * Resolves a shooting timestamp without inventing timezone facts:
 * EXIF original → digitized → modified → file mtime. Missing offsets are
 * labelled `-local`; file-modified fallback is prefixed `mtime-`.
 */
export function resolveRenameTime(tags: MetadataTag[], lastModified: number): ResolvedRenameTime {
  for (const candidate of SOURCES) {
    const rawDate = tagValue(tags, candidate.dateTag)
    if (!rawDate) continue
    const parsed = parseExifDate(rawDate)
    if (!parsed) continue
    const offset = normalizeExifOffset(tagValue(tags, candidate.offsetTag))
    const stamp = `${parsed.date}-${parsed.time}`
    let label: string
    if (candidate.source === 'exif-original') label = offset ? `${stamp}${offset}` : `${stamp}-local`
    else label = `${stamp}-${candidate.source.slice(5)}${offset ?? '-local'}`
    return {
      source: candidate.source,
      label,
      timeZone: offset ? `${offset.slice(0, 3)}:${offset.slice(3)}` : null,
      timeZoneKnown: offset !== null,
      sortKey: parsed.sortKey,
    }
  }
  const date = new Date(Number.isFinite(lastModified) && lastModified > 0 ? lastModified : 0)
  const pad = (value: number) => String(value).padStart(2, '0')
  const datePart = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`
  const timePart = `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  return {
    source: 'file-mtime',
    label: `mtime-${datePart}-${timePart}`,
    timeZone: null,
    timeZoneKnown: false,
    sortKey: Number(`${datePart}${timePart}`),
  }
}

const SOURCE_RANK: Record<RenameTimeSource, number> = {
  'exif-original': 0,
  'exif-digitized': 1,
  'exif-modified': 2,
  'file-mtime': 3,
}

function splitExtension(name: string): { base: string; ext: string } {
  const cleaned = name.replace(/[\\/]+/g, '_')
  const dot = cleaned.lastIndexOf('.')
  const stem = dot > 0 ? cleaned.slice(0, dot) : cleaned
  const rawExt = dot > 0 ? cleaned.slice(dot).toLowerCase() : ''
  const ext = /^\.[a-z0-9]{1,8}$/.test(rawExt) ? rawExt : '.jpg'
  return { base: sanitizeSegment(stem) || 'photo', ext }
}

/**
 * Builds deterministic renamed copies (ZIP member names) sorted by resolved time,
 * then source rank, original name and input order. Collisions get `-2`, `-3`… suffixes.
 */
export function buildRenamePlan(files: RenamePlanInput[], config: ExifRenameConfig = DEFAULT_EXIF_RENAME_CONFIG): RenamePlanResult {
  const items = files.map((file, index) => ({ file, index, time: resolveRenameTime(file.tags, file.lastModified) }))
  items.sort(
    (a, b) =>
      a.time.sortKey - b.time.sortKey ||
      SOURCE_RANK[a.time.source] - SOURCE_RANK[b.time.source] ||
      a.file.name.localeCompare(b.file.name) ||
      a.index - b.index,
  )
  const used = new Set<string>()
  const entries: RenamePlanEntry[] = []
  for (const item of items) {
    const { base, ext } = splitExtension(item.file.name)
    const shortBase = base.slice(0, MAX_RENAME_BASE)
    const prefix = config.prefix ? `${config.prefix}-` : ''
    const namePart = config.includeOriginalName ? `-${shortBase}` : ''
    const stem = `${prefix}${item.time.label}${namePart}`
    let targetName = `${stem}${ext}`
    let counter = 2
    while (used.has(targetName.toLowerCase())) {
      targetName = `${stem}-${counter}${ext}`
      counter += 1
    }
    used.add(targetName.toLowerCase())
    entries.push({
      originalName: item.file.name,
      targetName,
      source: item.time.source,
      timeZone: item.time.timeZone,
      timeZoneKnown: item.time.timeZoneKnown,
      inputIndex: item.index,
    })
  }
  return { entries }
}
