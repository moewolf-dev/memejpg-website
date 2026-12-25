/** Safe, unique, readable file names for an exported photo. */

const FALLBACK_STEM = 'photo'
const FORBIDDEN = /[<>:"/\\|?*\u0000-\u001f]/g
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i

export function sanitiseStem(raw: string): string {
  const trimmed = raw.trim().replace(FORBIDDEN, '-').replace(/\.+$/g, '')
  let stem = trimmed.slice(0, 96) || FALLBACK_STEM
  if (RESERVED.test(stem)) stem = `${FALLBACK_STEM}-${stem}`
  return stem
}

export function sourceStem(name: string): string {
  const base = name.replace(/\\/g, '/').split('/').pop() ?? ''
  const withoutExtension = base.replace(/\.[^.]+$/, '')
  return sanitiseStem(withoutExtension)
}

export function extensionFor(mime: 'image/png' | 'image/jpeg'): 'png' | 'jpg' {
  return mime === 'image/jpeg' ? 'jpg' : 'png'
}

/** Appends -2, -3... when two source names would collide in the ZIP. */
export function makeUniqueName(base: string, used: Set<string>): string {
  const dot = base.lastIndexOf('.')
  const hasExtension = dot > 0
  const stem = hasExtension ? base.slice(0, dot) : base
  const extension = hasExtension ? base.slice(dot) : ''
  let candidate = `${stem}${extension}`
  let counter = 2
  while (used.has(candidate.toLowerCase())) {
    candidate = `${stem}-${counter}${extension}`
    counter += 1
  }
  used.add(candidate.toLowerCase())
  return candidate
}

export function outputName(options: {
  sourceName: string
  presetId: string
  width: number
  height: number
  mime: 'image/png' | 'image/jpeg'
  used?: Set<string>
}): string {
  const preset = sanitiseStem(options.presetId)
  const base = `${sourceStem(options.sourceName)}-${preset}-${options.width}x${options.height}.${extensionFor(options.mime)}`
  return options.used ? makeUniqueName(base, options.used) : base
}
