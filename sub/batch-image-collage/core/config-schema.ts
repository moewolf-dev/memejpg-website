/**
 * Normalisation and validation of an untrusted configuration payload.
 *
 * Every entry point (localStorage, share URL, automation API) funnels through
 * `normalizeConfig()` before the rest of the app sees it: unknown keys are
 * dropped, missing keys fall back to defaults, out-of-range numbers are clamped,
 * and nothing throws. Callers that need to tell the user *why* something was
 * adjusted can inspect the returned warnings.
 */

import {
  CONFIG_SCHEMA_VERSION,
  DEFAULT_ANIMATION,
  DEFAULT_NAMING,
  DEFAULT_BACKGROUND,
  DEFAULT_OUTPUT,
  DEFAULT_SAFE_AREA,
  DEFAULT_STYLE,
  createDefaultConfig,
  type AnimationFormat,
  type NamingSpec,
  type AnimationSpec,
  type BackgroundSpec,
  type CollageConfig,
  type FitMode,
  type LayoutParamValue,
  type MotionMode,
  type OutputSpec,
  type SafeArea,
  type SpacingUnit,
  type StyleSpec,
} from '../types/config'
import { MAX_EDGE, checkSize, pixelsOf } from './limits'
import { normalizeSeed } from './random'

export interface ConfigWarning {
  field: string
  reason: string
}

export interface NormalizeResult {
  config: CollageConfig
  warnings: ConfigWarning[]
}

const FIT_MODES: readonly FitMode[] = ['contain', 'cover']

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR.test(value)
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(max, Math.max(min, Math.round(parsed)))
}

function normalizeStyle(input: unknown, warnings: ConfigWarning[]): StyleSpec {
  if (!isPlainObject(input)) return { ...DEFAULT_STYLE }
  const unit = (value: unknown, fallback: SpacingUnit): SpacingUnit =>
    value === '%' || value === 'px' ? value : fallback

  const style: StyleSpec = {
    gap: clampNumber(input.gap, DEFAULT_STYLE.gap, 0, MAX_EDGE / 2),
    gapUnit: unit(input.gapUnit, DEFAULT_STYLE.gapUnit),
    padding: clampNumber(input.padding, DEFAULT_STYLE.padding, 0, MAX_EDGE / 2),
    paddingUnit: unit(input.paddingUnit, DEFAULT_STYLE.paddingUnit),
    radius: clampNumber(input.radius, DEFAULT_STYLE.radius, 0, MAX_EDGE / 2),
    borderWidth: clampNumber(input.borderWidth, DEFAULT_STYLE.borderWidth, 0, 256),
    borderColor: isHexColor(input.borderColor) ? input.borderColor : DEFAULT_STYLE.borderColor,
    shadow: typeof input.shadow === 'boolean' ? input.shadow : DEFAULT_STYLE.shadow,
  }
  if (isHexColor(input.borderColor) === false && input.borderColor !== undefined) {
    warnings.push({ field: 'style.borderColor', reason: 'invalid-hex-color' })
  }
  return style
}

function normalizeBackground(input: unknown, warnings: ConfigWarning[]): BackgroundSpec {
  if (!isPlainObject(input)) return { ...DEFAULT_BACKGROUND }

  switch (input.kind) {
    case 'solid':
      if (!isHexColor(input.color)) {
        warnings.push({ field: 'background.color', reason: 'invalid-hex-color' })
        return { ...DEFAULT_BACKGROUND }
      }
      return { kind: 'solid', color: input.color }

    case 'linear-gradient':
      if (!isHexColor(input.from) || !isHexColor(input.to)) {
        warnings.push({ field: 'background.gradient', reason: 'invalid-hex-color' })
        return { ...DEFAULT_BACKGROUND }
      }
      return {
        kind: 'linear-gradient',
        from: input.from,
        to: input.to,
        angle: clampNumber(input.angle, 90, 0, 360),
      }

    case 'radial-gradient':
      if (!isHexColor(input.inner) || !isHexColor(input.outer)) {
        warnings.push({ field: 'background.gradient', reason: 'invalid-hex-color' })
        return { ...DEFAULT_BACKGROUND }
      }
      return { kind: 'radial-gradient', inner: input.inner, outer: input.outer }

    case 'transparent':
      return { kind: 'transparent' }

    case 'blur-sample':
      return { kind: 'blur-sample', amount: clampNumber(input.amount, 40, 0, 100) }

    case 'image':
      // Restored configs never carry the actual image; keep the fields but let
      // the UI fall back to a solid background until the user re-picks a file.
      return {
        kind: 'image',
        assetId: typeof input.assetId === 'string' && input.assetId !== '' ? input.assetId : '',
        opacity: clampNumber(input.opacity, 1, 0, 1),
      }

    default:
      warnings.push({ field: 'background.kind', reason: 'unknown-kind' })
      return { ...DEFAULT_BACKGROUND }
  }
}

function normalizeOutput(input: unknown, warnings: ConfigWarning[]): OutputSpec {
  const candidate = isPlainObject(input) ? input : {}
  const raw: OutputSpec = {
    width: clampNumber(candidate.width, DEFAULT_OUTPUT.width, 1, MAX_EDGE),
    height: clampNumber(candidate.height, DEFAULT_OUTPUT.height, 1, MAX_EDGE),
    presetId: typeof candidate.presetId === 'string' && candidate.presetId !== '' ? candidate.presetId : undefined,
  }
  if (candidate.width !== undefined && raw.width !== Number(candidate.width)) {
    warnings.push({ field: 'output.width', reason: 'clamped' })
  }
  if (candidate.height !== undefined && raw.height !== Number(candidate.height)) {
    warnings.push({ field: 'output.height', reason: 'clamped' })
  }
  const check = checkSize(raw)
  if (!check.ok) {
    warnings.push({ field: 'output', reason: check.violations[0]?.reason ?? 'invalid' })
    return { ...DEFAULT_OUTPUT }
  }
  return raw
}

function normalizeLayoutParams(input: unknown, warnings: ConfigWarning[]): Record<string, LayoutParamValue> {
  if (!isPlainObject(input)) return {}
  const params: Record<string, LayoutParamValue> = {}
  for (const [key, value] of Object.entries(input)) {
    // Keep the payload predictable: no nested objects, no arrays.
    if (typeof value === 'number' && Number.isFinite(value)) {
      params[key] = value
    } else if (typeof value === 'boolean' || typeof value === 'string') {
      params[key] = value
    } else {
      warnings.push({ field: `layoutParams.${key}`, reason: 'unsupported-value' })
    }
  }
  return params
}

function normalizeSafeAreaInput(input: unknown, warnings: ConfigWarning[]): SafeArea {
  if (input === undefined) return { ...DEFAULT_SAFE_AREA }
  if (!isPlainObject(input)) {
    warnings.push({ field: 'safeArea', reason: 'not-an-object' })
    return { ...DEFAULT_SAFE_AREA }
  }
  const read = (key: keyof SafeArea): number => {
    const raw = input[key]
    if (raw === undefined) return 0
    const value = clampNumber(raw, 0, 0, MAX_EDGE / 2)
    if (typeof raw !== 'number' || !Number.isFinite(raw)) {
      warnings.push({ field: `safeArea.${key}`, reason: 'clamped' })
    }
    return value
  }
  return { top: read('top'), right: read('right'), bottom: read('bottom'), left: read('left') }
}

export function normalizeConfig(input: unknown): NormalizeResult {
  const warnings: ConfigWarning[] = []
  if (!isPlainObject(input)) {
    if (input !== undefined) warnings.push({ field: '$', reason: 'not-an-object' })
    return { config: createDefaultConfig(), warnings }
  }

  const sourceVersion = typeof input.version === 'number' ? input.version : CONFIG_SCHEMA_VERSION
  if (sourceVersion > CONFIG_SCHEMA_VERSION) {
    warnings.push({ field: 'version', reason: `newer-than-supported:${sourceVersion}` })
  }

  const allowDuplicate = typeof input.allowDuplicate === 'boolean' ? input.allowDuplicate : false
  const fit: FitMode = FIT_MODES.includes(input.fit as FitMode) ? (input.fit as FitMode) : 'cover'
  if (input.fit !== undefined && !FIT_MODES.includes(input.fit as FitMode)) {
    warnings.push({ field: 'fit', reason: 'unknown-fit-mode' })
  }

  const config: CollageConfig = {
    version: CONFIG_SCHEMA_VERSION,
    layoutId:
      typeof input.layoutId === 'string' && input.layoutId.trim() !== ''
        ? input.layoutId.trim()
        : createDefaultConfig().layoutId,
    layoutParams: normalizeLayoutParams(input.layoutParams, warnings),
    output: normalizeOutput(input.output, warnings),
    background: normalizeBackground(input.background, warnings),
    style: normalizeStyle(input.style, warnings),
    safeArea: normalizeSafeAreaInput(input.safeArea, warnings),
    fit,
    seed: normalizeSeed(typeof input.seed === 'number' || typeof input.seed === 'string' ? input.seed : 1),
    count: clampNumber(input.count, 1, 1, 30),
    allowDuplicate,
    animation: normalizeAnimation(input.animation, warnings),
    naming: normalizeNaming(input.naming, warnings),
  }

  return { config, warnings }
}

/**
 * Normalises the animation block (H-02). Every field is clamped rather than rejected:
 * an out-of-range value from a share link should still produce a usable preview.
 */
function normalizeAnimation(input: unknown, warnings: ConfigWarning[]): AnimationSpec {
  const source = (input ?? {}) as Partial<AnimationSpec>
  const fps = clampNumber(source.fps, DEFAULT_ANIMATION.fps, 1, 30)
  const durationMs = clampNumber(source.durationMs, DEFAULT_ANIMATION.durationMs, 100, 10_000)
  const loop = clampNumber(source.loop, DEFAULT_ANIMATION.loop, 0, 10)
  const motion: MotionMode = source.motion === 'reshuffle' ? 'reshuffle' : 'slide'
  if (source.motion !== undefined && source.motion !== 'reshuffle' && source.motion !== 'slide') {
    warnings.push({ field: 'animation.motion', reason: 'unknown-motion' })
  }
  const format: AnimationFormat = source.format === 'apng' ? 'apng' : 'gif'
  if (source.format !== undefined && source.format !== 'apng' && source.format !== 'gif') {
    warnings.push({ field: 'animation.format', reason: 'unknown-format' })
  }
  return { enabled: source.enabled === true, format, fps, durationMs, loop, motion }
}

/** Trims the pattern, bounds its length and falls back to the default. */
function normalizeNaming(input: unknown, warnings: ConfigWarning[]): NamingSpec {
  const source = (input ?? {}) as Partial<NamingSpec>
  const raw = typeof source.pattern === 'string' ? source.pattern.trim() : ''
  if (raw.length > 120) warnings.push({ field: 'naming.pattern', reason: 'pattern-too-long' })
  const pattern = raw.slice(0, 120) || DEFAULT_NAMING.pattern
  return { pattern }
}

export interface ConfigValidation {
  ok: boolean
  problems: string[]
}

/** Structural + limit validation for a already-normalised config. */
export function validateConfig(config: CollageConfig): ConfigValidation {
  const problems: string[] = []
  const size = checkSize(config.output)
  if (!size.ok) problems.push(...size.violations.map((v) => `output: ${v.message}`))
  if (pixelsOf(config.output) === 0) problems.push('output: zero pixels')
  if (!Number.isInteger(config.count) || config.count < 1 || config.count > 30) {
    problems.push('count: must be an integer between 1 and 30')
  }
  if (!Number.isInteger(config.seed) || config.seed < 0 || config.seed > 0xffffffff) {
    problems.push('seed: must be a uint32')
  }
  if (config.layoutId.trim() === '') problems.push('layoutId: required')

  const safe = config.safeArea ?? DEFAULT_SAFE_AREA
  if (safe.left + safe.right >= config.output.width) problems.push('safeArea: consumes the full width')
  if (safe.top + safe.bottom >= config.output.height) problems.push('safeArea: consumes the full height')
  return { ok: problems.length === 0, problems }
}
