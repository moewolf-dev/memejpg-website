/**
 * Untrusted configuration enters through storage, the page API and query state.
 * This module is the single normaliser: unknown keys are dropped and every value
 * is bounded before it reaches the renderer.
 */

import { DEFAULT_PRESET_IDS, findPreset, presetsForKind } from '../data/presets'
import { MAX_DPI, MAX_EDGE, MAX_QUALITY, MIN_DPI, MIN_QUALITY, fitWithinLimits, mmToPixels } from './limits'
import type { ConfigWarning, FitConfig, FitKind, FitMode, OutputMime } from './types'

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i
const OUTPUT_MIMES: readonly OutputMime[] = ['image/png', 'image/jpeg']

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR.test(value)
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function finiteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

export function createDefaultConfig(kind: FitKind): FitConfig {
  const preset = findPreset(kind, DEFAULT_PRESET_IDS[kind]) ?? presetsForKind(kind)[0]
  return {
    version: 1,
    presetId: preset.id,
    width: preset.width,
    height: preset.height,
    format: 'image/png',
    quality: 0.92,
    fit: 'cover',
    background: '#ffffff',
    transparent: false,
    dpi: preset.kind === 'document' ? preset.dpi : 300,
  }
}

export interface NormalizeConfigResult {
  config: FitConfig
  warnings: ConfigWarning[]
}

/**
 * Apply a partial config while keeping preset semantics:
 * - choosing a preset derives its pixel dimensions;
 * - changing DPI on a document preset recalculates its pixels;
 * - explicitly supplied width/height always win (needed for custom sizes);
 * - avatars are always square.
 */
export function applyFitConfigPatch(
  kind: FitKind,
  current: FitConfig,
  input: unknown,
): NormalizeConfigResult {
  const warnings: ConfigWarning[] = []
  const patch = isPlainObject(input) ? input : {}
  if (input !== undefined && !isPlainObject(input)) {
    warnings.push({ field: '$', reason: 'not-an-object' })
  }

  let presetId = current.presetId
  if (typeof patch.presetId === 'string' && patch.presetId.trim() !== '') {
    const candidate = patch.presetId.trim()
    if (candidate === 'custom' || findPreset(kind, candidate)) {
      presetId = candidate
    } else {
      warnings.push({ field: 'presetId', reason: 'unknown-preset' })
    }
  }

  let dpi = current.dpi
  let dpiSetByPatch = false
  if (patch.dpi !== undefined) {
    const parsed = finiteNumber(patch.dpi)
    if (parsed === null) {
      warnings.push({ field: 'dpi', reason: 'not-a-number' })
    } else {
      const next = Math.round(Math.min(MAX_DPI, Math.max(MIN_DPI, parsed)))
      if (next !== parsed) warnings.push({ field: 'dpi', reason: 'clamped' })
      dpi = next
      dpiSetByPatch = true
      if (kind === 'document') dpi = next
    }
  }

  const presetChanged = presetId !== current.presetId
  let width = current.width
  let height = current.height

  const preset = findPreset(kind, presetId)
  // Selecting a document preset mirrors the UI: it adopts that preset's print
  // DPI (for example 350 for the Chinese ID card) unless the same patch sets an
  // explicit DPI. Without this, configure({ presetId }) would return different
  // pixels from the dimensions advertised by capabilities().
  if (presetChanged && !dpiSetByPatch && preset?.kind === 'document') {
    dpi = preset.dpi
  }
  const dpiChanged = dpi !== current.dpi
  const shouldDerive = preset !== undefined && (presetChanged || (kind === 'document' && dpiChanged))
  if (shouldDerive && preset) {
    if (preset.kind === 'document') {
      width = mmToPixels(preset.widthMm, dpi)
      height = mmToPixels(preset.heightMm, dpi)
    } else {
      width = preset.width
      height = preset.height
    }
  }

  // Explicit pixel values win over preset-derived values. An avatar therefore
  // remains square even when a caller sends only one side.
  if (kind === 'avatar') {
    const candidate = patch.width ?? patch.height
    if (candidate !== undefined) {
      const parsed = finiteNumber(candidate)
      if (parsed === null) {
        warnings.push({ field: 'width', reason: 'not-a-number' })
      } else {
        width = Math.round(parsed)
        height = width
        if (parsed !== width) warnings.push({ field: 'width', reason: 'rounded' })
      }
    }
  } else {
    if (patch.width !== undefined) {
      const parsed = finiteNumber(patch.width)
      if (parsed === null) warnings.push({ field: 'width', reason: 'not-a-number' })
      else {
        width = Math.round(parsed)
        if (parsed !== width) warnings.push({ field: 'width', reason: 'rounded' })
      }
    }
    if (patch.height !== undefined) {
      const parsed = finiteNumber(patch.height)
      if (parsed === null) warnings.push({ field: 'height', reason: 'not-a-number' })
      else {
        height = Math.round(parsed)
        if (parsed !== height) warnings.push({ field: 'height', reason: 'rounded' })
      }
    }
  }

  const belowMinimum = width < 1 || height < 1
  const bounded = fitWithinLimits(width, height)
  if (bounded.changed) {
    warnings.push({
      field: 'size',
      reason: belowMinimum ? 'minimum-1px' : `limited-to-${MAX_EDGE}px-and-16.78Mpx`,
    })
    width = bounded.width
    height = bounded.height
    if (kind === 'avatar') height = width
  }

  let format: OutputMime = current.format
  if (patch.format !== undefined) {
    if (OUTPUT_MIMES.includes(patch.format as OutputMime)) format = patch.format as OutputMime
    else warnings.push({ field: 'format', reason: 'unsupported-format' })
  }

  const rawQuality = finiteNumber(patch.quality)
  const quality =
    rawQuality === null
      ? current.quality
      : Math.min(MAX_QUALITY, Math.max(MIN_QUALITY, rawQuality))
  if (rawQuality !== null && quality !== rawQuality) warnings.push({ field: 'quality', reason: 'clamped' })

  let fit: FitMode = current.fit
  if (patch.fit !== undefined) {
    if (patch.fit === 'cover' || patch.fit === 'contain') fit = patch.fit
    else warnings.push({ field: 'fit', reason: 'unknown-fit-mode' })
  }

  let background = current.background
  if (patch.background !== undefined) {
    if (isHexColor(patch.background)) background = patch.background
    else warnings.push({ field: 'background', reason: 'invalid-hex-color' })
  }

  const transparent = format === 'image/png' && (patch.transparent !== undefined ? patch.transparent === true : current.transparent)

  return {
    config: {
      version: 1,
      presetId,
      width,
      height,
      format,
      quality,
      fit,
      background,
      transparent,
      dpi,
    },
    warnings,
  }
}

/** Normalises a complete config object (e.g. restored from storage). */
export function normalizeFitConfig(kind: FitKind, input: unknown): NormalizeConfigResult {
  const base = createDefaultConfig(kind)
  return applyFitConfigPatch(kind, base, input)
}

/** Applies the pixel output of a document preset after its DPI changes in the UI. */
export function documentSizeAtDpi(kind: FitKind, presetId: string, dpi: number): { width: number; height: number } | null {
  if (kind !== 'document') return null
  const preset = findPreset(kind, presetId)
  if (!preset || preset.kind !== 'document') return null
  return { width: mmToPixels(preset.widthMm, dpi), height: mmToPixels(preset.heightMm, dpi) }
}
