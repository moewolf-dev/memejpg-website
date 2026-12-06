/**
 * Output filename templates (product enhancement).
 *
 * A batch of thirty files named `memejpg-collage-free-grid-001-1080x1080.png` is hard
 * to tell apart after download. A template lets the user decide the shape:
 * `{platform}-{index}-{width}x{height}` or `{date}-{job}`.
 *
 * Everything is sanitised for cross-platform safety and the result is bounded, because
 * a template comes from a text field and may also arrive through a share link.
 */

export const DEFAULT_NAMING_PATTERN = '{preset}-{layout}-{index}-{width}x{height}'

export interface NamingContext {
  job: string
  /** 1-based output number. */
  index: number
  /** How many outputs this batch produces. */
  total: number
  width: number
  height: number
  /** Preset id when the user picked one. */
  preset?: string
  layout: string
  date: Date
  /** File extension without the dot. */
  extension: string
}

/** Placeholders a template may use. Anything else is left untouched (and stripped). */
export const NAMING_PLACEHOLDERS = ['job', 'index', 'total', 'width', 'height', 'preset', 'layout', 'date', 'ext'] as const

const MAX_LENGTH = 120
const ILLEGAL = /[\\/:*?"<>|\u0000-\u001f]/g

function pad(value: number): string {
  return String(Math.max(0, Math.trunc(value))).padStart(3, '0')
}

function isoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function sanitiseFileName(value: string): string {
  const cleaned = value
    .normalize('NFKC')
    .replace(ILLEGAL, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    // A leading dot hides the file on Unix; trailing dots/spaces are rejected on Windows.
    .replace(/^[-.]+|[-.]+$/g, '')
  return cleaned.slice(0, MAX_LENGTH)
}

/**
 * Renders a pattern. Unknown placeholders become empty, then the whole name is
 * sanitised; an empty result falls back to the default stem so a file is never unnamed.
 */
export function formatFileName(pattern: string, context: NamingContext): string {
  const values: Record<string, string> = {
    job: context.job,
    index: pad(context.index),
    total: pad(context.total),
    width: String(context.width),
    height: String(context.height),
    preset: context.preset ?? '',
    layout: context.layout,
    date: isoDate(context.date),
    ext: context.extension,
  }

  // An empty template falls back to the default pattern *rendered with this context*,
  // not to the pattern's literal text.
  const effective = pattern.trim() === '' ? DEFAULT_NAMING_PATTERN : pattern
  const rendered = effective.replace(/\{(\w+)\}/g, (_match, key: string) => values[key] ?? '')
  const stem = sanitiseFileName(rendered) || `memejpg-collage-${pad(context.index)}`

  // Never end with the extension twice: `{ext}` is a placeholder, not a suffix.
  const withExtension = stem.toLowerCase().endsWith(`.${context.extension}`) ? stem : `${stem}.${context.extension}`
  return withExtension
}

/** Cheap validation for the UI: unknown placeholders are the usual mistake. */
export function validatePattern(pattern: string): { ok: boolean; unknown: string[] } {
  const found = [...pattern.matchAll(/\{(\w+)\}/g)].map((match) => match[1])
  const unknown = found.filter((name) => !(NAMING_PLACEHOLDERS as readonly string[]).includes(name))
  return { ok: unknown.length === 0 && pattern.trim() !== '', unknown }
}
