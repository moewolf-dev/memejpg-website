import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export const MAX_REFLECTION_EDGE = 4096
export const MAX_REFLECTION_PIXELS = 4_000_000
export const MAX_REFLECTION_OUTPUT_PIXELS = 4_000_000
export const MAX_REFLECTION_GAP = 1024
export const MAX_REFLECTION_OPERATIONS = 128_000_000
export const REFLECTION_OPERATION_FACTOR = 8
export const DEFAULT_REFLECTION_CONFIG: ReflectionConfig = { gap: 16, heightPercent: 50, opacity: 50 }
export const REFLECTION_SEMANTICS =
  'output width=source width; output height=sourceHeight+gap+reflectionHeight where reflectionHeight=max(1,round(sourceHeight*heightPercent/100)); original rows [0,sourceHeight) copied byte-for-byte (original preserved); gap rows are transparent (0,0,0,0); reflection row k=0..reflectionHeight-1 maps x same and source y=sourceHeight-1-k (mirror across bottom edge) with RGB from source and alpha=round(sourceAlpha*opacity/100*fade) where fade=(reflectionHeight-1-k)/(reflectionHeight-1) (or 1 when reflectionHeight=1), so top uses configured opacity and bottom fades to 0; source alpha=0 reflection clears hidden RGB; sanitized PNG; not a simple flip or shadow'

export interface ReflectionConfig {
  gap: number
  heightPercent: number
  opacity: number
}

export interface ReflectionOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface ReflectionReport {
  sourceWidth: number
  sourceHeight: number
  width: number
  height: number
  gap: number
  reflectionHeight: number
  opacity: number
  totalPixels: number
  operations: number
  semantics: string
}

export interface ReflectionResult extends ReflectionReport {
  data: Uint8ClampedArray
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function isGap(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= MAX_REFLECTION_GAP
}

function isHeightPercent(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 100
}

function isOpacity(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= 100
}

export function normalizeReflectionConfig(
  input: unknown,
  base: ReflectionConfig = DEFAULT_REFLECTION_CONFIG,
): { config: ReflectionConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.gap !== undefined) {
    const value = toNumber(patch.gap)
    if (isGap(value)) config.gap = value
    else warnings.push({ field: 'gap', reason: `expected-integer-0-${MAX_REFLECTION_GAP}` })
  }
  if (patch.heightPercent !== undefined) {
    const value = toNumber(patch.heightPercent)
    if (isHeightPercent(value)) config.heightPercent = value
    else warnings.push({ field: 'heightPercent', reason: 'expected-integer-1-100' })
  }
  if (patch.opacity !== undefined) {
    const value = toNumber(patch.opacity)
    if (isOpacity(value)) config.opacity = value
    else warnings.push({ field: 'opacity', reason: 'expected-integer-0-100' })
  }
  return { config, warnings }
}

export function parseReflectionConfig(input: unknown): ReflectionConfig {
  if (input == null) return { ...DEFAULT_REFLECTION_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('REFLECT-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: ReflectionConfig = { ...DEFAULT_REFLECTION_CONFIG }
  if (patch.gap !== undefined) {
    const value = toNumber(patch.gap)
    if (!isGap(value)) throw new E('REFLECT-1001', `gap must be an integer 0..${MAX_REFLECTION_GAP}`)
    config.gap = value
  }
  if (patch.heightPercent !== undefined) {
    const value = toNumber(patch.heightPercent)
    if (!isHeightPercent(value)) throw new E('REFLECT-1001', 'heightPercent must be an integer 1..100')
    config.heightPercent = value
  }
  if (patch.opacity !== undefined) {
    const value = toNumber(patch.opacity)
    if (!isOpacity(value)) throw new E('REFLECT-1001', 'opacity must be an integer 0..100')
    config.opacity = value
  }
  return config
}

export function reflectionFadeAlpha(sourceAlpha: number, row: number, reflectionHeight: number, opacityPercent: number): number {
  if (sourceAlpha <= 0 || opacityPercent <= 0) return 0
  const fade = reflectionHeight <= 1 ? 1 : (reflectionHeight - 1 - row) / (reflectionHeight - 1)
  return Math.max(0, Math.min(255, Math.round((sourceAlpha * opacityPercent * fade) / 100)))
}

/** Expanded-canvas mirror reflection with configurable gap/height/opacity linear fade; original preserved. */
export async function reflectionPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: unknown = DEFAULT_REFLECTION_CONFIG,
  options: ReflectionOptions = {},
): Promise<ReflectionResult> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new E('REFLECT-1001', 'invalid dimensions')
  if (width > MAX_REFLECTION_EDGE || height > MAX_REFLECTION_EDGE || width * height > MAX_REFLECTION_PIXELS) throw new E('REFLECT-1004', 'source limit exceeded')
  if (data.length < width * height * 4) throw new E('REFLECT-1001', 'invalid pixel buffer')
  const config = parseReflectionConfig(rawConfig)
  const reflectionHeight = Math.max(1, Math.round((height * config.heightPercent) / 100))
  const outHeight = height + config.gap + reflectionHeight
  const totalPixels = width * outHeight
  if (outHeight > MAX_REFLECTION_EDGE || totalPixels > MAX_REFLECTION_OUTPUT_PIXELS) throw new E('REFLECT-1004', 'output canvas limit exceeded')
  const operations = totalPixels * REFLECTION_OPERATION_FACTOR + width * height
  if (!Number.isFinite(operations) || operations > MAX_REFLECTION_OPERATIONS) throw new E('REFLECT-1004', 'operation limit exceeded')
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('REFLECT-9001', 'cancelled')
  }
  const yieldPoint = async () => {
    check()
    await yieldEvery()
    check()
  }
  const out = new Uint8ClampedArray(totalPixels * 4)
  await yieldPoint()
  // Original rows copied byte-for-byte; gap rows remain transparent zeros.
  for (let y = 0; y < height; y += 1) {
    if (y > 0 && y % 32 === 0) await yieldPoint()
    out.set(data.subarray(y * width * 4, (y + 1) * width * 4), y * width * 4)
  }
  for (let row = 0; row < reflectionHeight; row += 1) {
    if (row > 0 && row % 32 === 0) await yieldPoint()
    const srcY = height - 1 - row
    const destY = height + config.gap + row
    for (let x = 0; x < width; x += 1) {
      const srcAt = (srcY * width + x) * 4
      const srcAlpha = data[srcAt + 3]
      if (srcAlpha === 0) continue
      const alpha = reflectionFadeAlpha(srcAlpha, row, reflectionHeight, config.opacity)
      if (alpha === 0) continue
      const destAt = (destY * width + x) * 4
      out[destAt] = data[srcAt]
      out[destAt + 1] = data[srcAt + 1]
      out[destAt + 2] = data[srcAt + 2]
      out[destAt + 3] = alpha
    }
  }
  check()
  return {
    data: out,
    width,
    height: outHeight,
    sourceWidth: width,
    sourceHeight: height,
    gap: config.gap,
    reflectionHeight,
    opacity: config.opacity,
    totalPixels,
    operations,
    semantics: REFLECTION_SEMANTICS,
  }
}
