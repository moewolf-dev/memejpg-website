import { ToolkitError } from './errors'
import type { ConfigWarning } from './exif'

export const MAX_SCALE_SEGMENTS = 20
export const SCALE_ASSUMPTION = 'Planar image measurement only; no perspective or non-planar correction.'
const UNIT_PATTERN = /^[A-Za-z]{1,8}$/

export interface ScaleLine {
  x1: number
  y1: number
  x2: number
  y2: number
}

export interface ScaleSegment extends ScaleLine {
  name: string
}

export interface ScaleMeasureConfig {
  reference: ScaleLine
  unitLength: number
  unit: string
  segments: ScaleSegment[]
}

export const DEFAULT_SCALE_CONFIG: ScaleMeasureConfig = {
  reference: { x1: 0, y1: 0, x2: 0, y2: 0 },
  unitLength: 1,
  unit: 'mm',
  segments: [],
}

function finitePoint(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function validLine(value: unknown): value is ScaleLine {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const line = value as Record<string, unknown>
  return ['x1', 'y1', 'x2', 'y2'].every((key) => finitePoint(line[key])) && Object.keys(line).length === 4
}

export function normalizeScaleMeasureConfig(
  input: unknown,
  base: ScaleMeasureConfig = DEFAULT_SCALE_CONFIG,
): { config: ScaleMeasureConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config: ScaleMeasureConfig = { ...base, reference: { ...base.reference }, segments: base.segments.map((segment) => ({ ...segment })) }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.reference !== undefined) {
    if (validLine(patch.reference)) config.reference = { ...patch.reference }
    else warnings.push({ field: 'reference', reason: 'expected-line-with-numeric-coordinates' })
  }
  if (patch.unitLength !== undefined) {
    const value = Number(patch.unitLength)
    if (Number.isFinite(value) && value > 0 && value <= 1_000_000_000) config.unitLength = value
    else {
      warnings.push({ field: 'unitLength', reason: 'expected-positive-number' })
      config.unitLength = 0
    }
  }
  if (patch.unit !== undefined) {
    const value = typeof patch.unit === 'string' ? patch.unit.trim() : ''
    if (UNIT_PATTERN.test(value)) config.unit = value
    else {
      warnings.push({ field: 'unit', reason: 'expected-letters-1-8' })
      config.unit = ''
    }
  }
  if (patch.segments !== undefined) {
    if (!Array.isArray(patch.segments) || patch.segments.length > MAX_SCALE_SEGMENTS) {
      warnings.push({ field: 'segments', reason: `expected-array-max-${MAX_SCALE_SEGMENTS}` })
      config.segments = []
    } else {
      const valid = patch.segments.every((segment) => {
        if (typeof segment !== 'object' || segment === null || Array.isArray(segment)) return false
        const raw = segment as Record<string, unknown>
        const names = Object.keys(raw).filter((key) => key !== 'name')
        if (names.length !== 4 || !['x1', 'y1', 'x2', 'y2'].every((key) => key in raw && finitePoint(raw[key]))) return false
        return raw.name === undefined || (typeof raw.name === 'string' && raw.name.trim().length > 0 && raw.name.trim().length <= 64)
      })
      if (valid) {
        config.segments = (patch.segments as Array<ScaleLine & { name?: string }>).map((segment, index) => ({
          name: (segment.name ?? `line-${index + 1}`).trim(),
          x1: segment.x1,
          y1: segment.y1,
          x2: segment.x2,
          y2: segment.y2,
        }))
      } else {
        warnings.push({ field: 'segments', reason: 'invalid-segment' })
        config.segments = []
      }
    }
  }
  return { config, warnings }
}

export function linePixelLength(line: ScaleLine): number {
  return Math.hypot(line.x2 - line.x1, line.y2 - line.y1)
}

function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6
}

export interface ScaleMeasurement {
  name: string
  x1: number
  y1: number
  x2: number
  y2: number
  pixelLength: number
  length: number
}

export interface ScaleMeasureResult {
  tool: 'scale-measure'
  version: '1.0'
  width: number
  height: number
  unit: string
  unitLength: number
  reference: ScaleLine & { pixelLength: number }
  unitsPerPixel: number
  measurementCount: number
  measurements: ScaleMeasurement[]
  assumptions: string
  deviceIndependent: true
}

function inBounds(line: ScaleLine, width: number, height: number): boolean {
  return [line.x1, line.x2].every((x) => x >= 0 && x <= width) && [line.y1, line.y2].every((y) => y >= 0 && y <= height)
}

export function measureScale(config: ScaleMeasureConfig, width: number, height: number): ScaleMeasureResult {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new ToolkitError('SCALE-1011', 'invalid image dimensions')
  }
  if (!UNIT_PATTERN.test(config.unit) || !(config.unitLength > 0) || !Number.isFinite(config.unitLength)) {
    throw new ToolkitError('SCALE-1011', 'invalid unit or reference length')
  }
  if (!inBounds(config.reference, width, height)) throw new ToolkitError('SCALE-1009', 'reference line is outside image bounds')
  const referencePixelLength = linePixelLength(config.reference)
  if (!(referencePixelLength > 0)) throw new ToolkitError('SCALE-1011', 'reference line has zero length')
  if (config.segments.length < 1 || config.segments.length > MAX_SCALE_SEGMENTS) {
    throw new ToolkitError('SCALE-1011', 'at least one measurement segment is required')
  }
  const unitsPerPixel = config.unitLength / referencePixelLength
  const measurements: ScaleMeasurement[] = []
  for (const segment of config.segments) {
    if (!inBounds(segment, width, height)) throw new ToolkitError('SCALE-1009', `segment ${segment.name} is outside image bounds`)
    const pixelLength = linePixelLength(segment)
    if (!(pixelLength > 0)) throw new ToolkitError('SCALE-1011', `segment ${segment.name} has zero length`)
    measurements.push({
      name: segment.name,
      x1: segment.x1,
      y1: segment.y1,
      x2: segment.x2,
      y2: segment.y2,
      pixelLength: round6(pixelLength),
      length: round6(pixelLength * unitsPerPixel),
    })
  }
  return {
    tool: 'scale-measure',
    version: '1.0',
    width,
    height,
    unit: config.unit,
    unitLength: config.unitLength,
    reference: { ...config.reference, pixelLength: round6(referencePixelLength) },
    unitsPerPixel: Math.round(unitsPerPixel * 1e9) / 1e9,
    measurementCount: measurements.length,
    measurements,
    assumptions: SCALE_ASSUMPTION,
    deviceIndependent: true,
  }
}
