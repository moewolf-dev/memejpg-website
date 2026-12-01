/**
 * Output file naming (G-10).
 *
 * `<preset>-<layout>-<sequence>-<width>x<height>.<ext>`, sanitised for every OS
 * and de-duplicated so a batch never silently overwrites its own files.
 */

export interface FileNameInput {
  presetId?: string
  layoutId: string
  sequence: number
  width: number
  height: number
  mime: string
  /** Optional user-facing prefix (job date, template). */
  prefix?: string
}

const MIME_EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
}

const MAX_SEGMENT = 40
const ILLEGAL = /[\\/:*?"<>|\u0000-\u001f]/g

/** Replaces anything a filesystem would reject, without dropping the meaning. */
export function sanitiseSegment(value: string): string {
  const cleaned = value
    .normalize('NFKC')
    .replace(ILLEGAL, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
  return cleaned.slice(0, MAX_SEGMENT) || 'untitled'
}

export function extensionFor(mime: string): string {
  return MIME_EXTENSIONS[mime] ?? 'png'
}

export function buildFileName(input: FileNameInput): string {
  const parts: string[] = []
  if (input.prefix) parts.push(sanitiseSegment(input.prefix))
  if (input.presetId) parts.push(sanitiseSegment(input.presetId))
  parts.push(sanitiseSegment(input.layoutId))
  parts.push(String(Math.max(1, Math.trunc(input.sequence))).padStart(3, '0'))
  parts.push(`${Math.max(1, Math.trunc(input.width))}x${Math.max(1, Math.trunc(input.height))}`)

  // Every name ends with "-<seq>-<w>x<h>", so Windows reserved stems (CON, NUL,
  // ...) can never occur; a leading dot would hide the file, so strip it.
  const base = parts.join('-').replace(/^\.+/, '') || 'collage'
  return `${base}.${extensionFor(input.mime)}`
}

/** Appends `-2`, `-3`, ... until the name is unused. Mutates `used`. */
export function ensureUniqueName(name: string, used: Set<string>): string {
  if (!used.has(name)) {
    used.add(name)
    return name
  }

  const dot = name.lastIndexOf('.')
  const stem = dot > 0 ? name.slice(0, dot) : name
  const extension = dot > 0 ? name.slice(dot) : ''

  for (let counter = 2; counter < 10_000; counter += 1) {
    const candidate = `${stem}-${counter}${extension}`
    if (!used.has(candidate)) {
      used.add(candidate)
      return candidate
    }
  }
  throw new Error('could not find a unique file name')
}

/**
 * Directory layout for a batch (§G-09):
 * `MemeJPG-Collage/YYYY-MM-DD/<jobId>/`
 */
export function batchDirectorySegments(jobId: string, date: Date): string[] {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return ['MemeJPG-Collage', `${year}-${month}-${day}`, sanitiseSegment(jobId)]
}
