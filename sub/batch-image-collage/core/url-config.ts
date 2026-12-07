/**
 * Share-link configuration codec (D-30 / B-21).
 *
 * Design constraints:
 * - only whitelisted, non-sensitive fields may be serialised; file names,
 *   paths and image data never leave the browser through a URL;
 * - defaults are omitted, keys are short and emitted in a fixed order so the
 *   same config always produces the same link;
 * - decoding never throws: bad values degrade to defaults with warnings;
 * - the query string is capped at 2048 characters; oversized layout parameters
 *   are dropped rather than producing an unusable link.
 */

import type { BackgroundSpec, CollageConfig, LayoutParamValue } from '../types/config'
import { createDefaultConfig, DEFAULT_ANIMATION, DEFAULT_NAMING, DEFAULT_STYLE } from '../types/config'
import { normalizeConfig, type ConfigWarning } from './config-schema'
import { checkSize } from './limits'
import { formatSeed, normalizeSeed } from './random'

export const SHARE_QUERY_MAX_LENGTH = 2048

/** Keys that may appear in a share link. Everything else is ignored on read. */
export const SHARE_KEYS = [
  'v',
  'l',
  'p',
  'w',
  'h',
  's',
  'n',
  'd',
  'f',
  'g',
  'm',
  'r',
  'b',
  'bc',
  'sh',
  'gu',
  'mu',
  'sa',
  'bg',
  'lp',
  'a',
  'nm',
] as const

const DEFAULT = createDefaultConfig()
const DEFAULT_BACKGROUND_COLOR = '#ffffff'

function encodeBackground(background: BackgroundSpec): string | null {
  switch (background.kind) {
    case 'solid':
      return background.color.toLowerCase() === DEFAULT_BACKGROUND_COLOR ? null : `solid:${background.color}`
    case 'linear-gradient':
      return `linear:${background.from},${background.to},${Math.round(background.angle)}`
    case 'radial-gradient':
      return `radial:${background.inner},${background.outer}`
    case 'transparent':
      return 'transparent'
    case 'blur-sample':
      return `blur:${Math.round(background.amount)}`
    case 'image':
      // Never serialise image backgrounds: the asset is session-local.
      return null
    default:
      return null
  }
}

function encodeLayoutParams(params: Record<string, LayoutParamValue>): string | null {
  const entries = Object.entries(params).sort(([a], [b]) => a.localeCompare(b))
  if (entries.length === 0) return null
  const parts = entries.map(([key, value]) => {
    // Type tags keep `false` distinguishable from the number 0 after decoding.
    if (typeof value === 'boolean') return `${key}:b${value ? 1 : 0}`
    if (typeof value === 'number') return `${key}:${Number.isInteger(value) ? value : value.toFixed(3)}`
    return `${key}:s~${value}`
  })
  return parts.join(';')
}

function decodeLayoutParams(raw: string | null, warnings: ConfigWarning[]): Record<string, LayoutParamValue> {
  if (!raw) return {}
  const params: Record<string, LayoutParamValue> = {}
  for (const chunk of raw.split(';')) {
    if (chunk === '') continue
    const separator = chunk.indexOf(':')
    if (separator <= 0) {
      warnings.push({ field: 'lp', reason: 'malformed-entry' })
      continue
    }
    const key = chunk.slice(0, separator)
    const value = chunk.slice(separator + 1)
    if (value === 'b1' || value === 'b0') {
      params[key] = value === 'b1'
      continue
    }
    if (value.startsWith('s~')) {
      params[key] = value.slice(2)
      continue
    }
    const asNumber = Number(value)
    params[key] = Number.isFinite(asNumber) ? asNumber : value
  }
  return params
}

function decodeBackground(raw: string | null, warnings: ConfigWarning[]): BackgroundSpec | undefined {
  if (!raw) return undefined
  const [kind, ...rest] = raw.split(':')
  const payload = rest.join(':')

  switch (kind) {
    case 'solid':
      return { kind: 'solid', color: payload }
    case 'linear': {
      const [from, to, angle] = payload.split(',')
      return { kind: 'linear-gradient', from, to, angle: Number(angle) }
    }
    case 'radial': {
      const [inner, outer] = payload.split(',')
      return { kind: 'radial-gradient', inner, outer }
    }
    case 'transparent':
      return { kind: 'transparent' }
    case 'blur':
      return { kind: 'blur-sample', amount: Number(payload) }
    default:
      warnings.push({ field: 'bg', reason: 'unknown-kind' })
      return undefined
  }
}

/**
 * Encodes a config into a query string (no leading `?`).
 * `v` is always emitted so a decoded link can report which schema version wrote
 * it; every other field is omitted when it matches the default.
 */
export function encodeConfig(config: CollageConfig): string {
  const parts: string[] = []
  const push = (key: string, value: string | number | null) => {
    if (value === null) return
    parts.push(`${key}=${encodeURIComponent(String(value))}`)
  }

  push('v', config.version)
  if (config.layoutId !== DEFAULT.layoutId) push('l', config.layoutId)

  // Size: a preset id alone is not enough to render, so width/height always win.
  const size = checkSize(config.output)
  if (size.ok) {
    if (config.output.presetId) push('p', config.output.presetId)
    if (config.output.width !== DEFAULT.output.width) push('w', config.output.width)
    if (config.output.height !== DEFAULT.output.height) push('h', config.output.height)
  }

  // 0x prefix keeps an all-digit hex seed from being re-read as a decimal seed.
  if (config.seed !== DEFAULT.seed) push('s', `0x${formatSeed(config.seed)}`)
  if (config.count !== DEFAULT.count) push('n', config.count)
  if (config.allowDuplicate !== DEFAULT.allowDuplicate) push('d', config.allowDuplicate ? 1 : 0)
  if (config.fit !== DEFAULT.fit) push('f', config.fit)

  if (config.style.gap !== DEFAULT_STYLE.gap) push('g', config.style.gap)
  if (config.style.gapUnit !== DEFAULT_STYLE.gapUnit) push('gu', config.style.gapUnit)
  if (config.style.padding !== DEFAULT_STYLE.padding) push('m', config.style.padding)
  if (config.style.paddingUnit !== DEFAULT_STYLE.paddingUnit) push('mu', config.style.paddingUnit)
  if (config.style.radius !== DEFAULT_STYLE.radius) push('r', config.style.radius)
  if (config.style.borderWidth !== DEFAULT_STYLE.borderWidth) push('b', config.style.borderWidth)
  if (config.style.borderColor.toLowerCase() !== DEFAULT_STYLE.borderColor) push('bc', config.style.borderColor)
  if (config.style.shadow !== DEFAULT_STYLE.shadow) push('sh', 1)

  const safe = config.safeArea
  if (safe && (safe.top || safe.right || safe.bottom || safe.left)) {
    push('sa', `${safe.top},${safe.right},${safe.bottom},${safe.left}`)
  }

  push('bg', encodeBackground(config.background))

  // Animation: `on/off,format,fps,duration,loop,motion`, all optional after the flag.
  const anim = config.animation
  if (
    anim.enabled ||
    anim.format !== DEFAULT_ANIMATION.format ||
    anim.fps !== DEFAULT_ANIMATION.fps ||
    anim.durationMs !== DEFAULT_ANIMATION.durationMs ||
    anim.loop !== DEFAULT_ANIMATION.loop ||
    anim.motion !== DEFAULT_ANIMATION.motion
  ) {
    push(
      'a',
      [anim.enabled ? 1 : 0, anim.format, anim.fps, anim.durationMs, anim.loop, anim.motion].join(','),
    )
  }

  if (config.naming.pattern !== DEFAULT_NAMING.pattern) push('nm', config.naming.pattern)

  const base = parts.join('&')
  const layoutParams = encodeLayoutParams(config.layoutParams)
  if (!layoutParams) return base

  const withParams = `${base}&lp=${encodeURIComponent(layoutParams)}`
  // Keep share links pasteable. Dropping layout params is better than emitting a
  // URL that chat clients and browsers truncate.
  return withParams.length <= SHARE_QUERY_MAX_LENGTH ? withParams : base
}

export interface DecodeResult {
  config: CollageConfig
  warnings: ConfigWarning[]
}

/** Decodes a query string (with or without `?`) into a normalised config. */
export function decodeConfig(query: string | URLSearchParams): DecodeResult {
  const params = typeof query === 'string' ? new URLSearchParams(query.replace(/^\?/, '')) : query
  const warnings: ConfigWarning[] = []

  const readNumber = (key: string): number | undefined => {
    const raw = params.get(key)
    if (raw === null || raw === '') return undefined
    const value = Number(raw)
    if (!Number.isFinite(value)) {
      warnings.push({ field: key, reason: 'not-a-number' })
      return undefined
    }
    return value
  }

  const partial: Record<string, unknown> = {}

  const version = readNumber('v')
  if (version !== undefined) partial.version = version

  const layoutId = params.get('l')
  if (layoutId) partial.layoutId = layoutId

  const presetId = params.get('p')
  const width = readNumber('w')
  const height = readNumber('h')
  if (width !== undefined || height !== undefined || presetId) {
    partial.output = {
      ...(width !== undefined ? { width } : {}),
      ...(height !== undefined ? { height } : {}),
      ...(presetId ? { presetId } : {}),
    }
  }

  const seed = params.get('s')
  if (seed) partial.seed = normalizeSeed(seed)

  const count = readNumber('n')
  if (count !== undefined) partial.count = count

  const duplicate = params.get('d')
  if (duplicate === '1' || duplicate === '0') partial.allowDuplicate = duplicate === '1'

  const fit = params.get('f')
  if (fit) partial.fit = fit

  const style: Record<string, unknown> = {}
  const gap = readNumber('g')
  if (gap !== undefined) style.gap = gap
  const padding = readNumber('m')
  if (padding !== undefined) style.padding = padding
  const radius = readNumber('r')
  if (radius !== undefined) style.radius = radius
  const borderWidth = readNumber('b')
  if (borderWidth !== undefined) style.borderWidth = borderWidth
  const gapUnit = params.get('gu')
  if (gapUnit) style.gapUnit = gapUnit
  const paddingUnit = params.get('mu')
  if (paddingUnit) style.paddingUnit = paddingUnit
  const borderColor = params.get('bc')
  if (borderColor) style.borderColor = borderColor
  if (params.get('sh') === '1') style.shadow = true
  if (Object.keys(style).length > 0) partial.style = style

  // Safe area: "top,right,bottom,left" in pixels, omitted when all zero.
  const safeAreaRaw = params.get('sa')
  if (safeAreaRaw) {
    const parts = safeAreaRaw.split(',').map((value) => Number(value))
    if (parts.length === 4 && parts.every((value) => Number.isFinite(value) && value >= 0)) {
      partial.safeArea = { top: parts[0], right: parts[1], bottom: parts[2], left: parts[3] }
    } else {
      warnings.push({ field: 'sa', reason: 'malformed-safe-area' })
    }
  }

  const animationRaw = params.get('a')
  if (animationRaw) {
    const [enabled, format, fps, duration, loop, motion] = animationRaw.split(',')
    partial.animation = {
      enabled: enabled === '1',
      format: format === 'apng' ? 'apng' : 'gif',
      fps: Number(fps),
      durationMs: Number(duration),
      loop: Number(loop),
      motion: motion === 'reshuffle' ? 'reshuffle' : 'slide',
    }
  }

  const namingRaw = params.get('nm')
  if (namingRaw) partial.naming = { pattern: namingRaw }

  const background = decodeBackground(params.get('bg'), warnings)
  if (background) partial.background = background

  const layoutParams = decodeLayoutParams(params.get('lp'), warnings)
  if (Object.keys(layoutParams).length > 0) partial.layoutParams = layoutParams

  const normalized = normalizeConfig(partial)
  return { config: normalized.config, warnings: [...warnings, ...normalized.warnings] }
}

/**
 * Removes share-link configuration keys from a query string, so a canonical URL
 * never multiplies into one indexable page per shared setting (D-30 / B-11).
 * Unknown/non-config params (utm_*, lang) are preserved.
 */
export function stripConfigParams(search: string): string {
  const params = new URLSearchParams(search)
  for (const key of SHARE_KEYS) params.delete(key)
  const remaining = params.toString()
  return remaining === '' ? '' : `?${remaining}`
}

export function buildShareQuery(config: CollageConfig): string {
  const query = encodeConfig(config)
  return query === '' ? '' : `?${query}`
}
