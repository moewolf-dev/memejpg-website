import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export const MAX_MOTION_EDGE = 4096
export const MAX_MOTION_PIXELS = 4_000_000
export const MIN_MOTION_LENGTH = 1
export const MAX_MOTION_LENGTH = 64
export const MIN_MOTION_ANGLE = 0
export const MAX_MOTION_ANGLE = 180
export const MAX_MOTION_OPERATIONS = 128_000_000
export const MOTION_OPERATION_FACTOR = 4
export const DEFAULT_MOTION_CONFIG: MotionConfig = { angle: 0, length: 9 }
export const MOTION_SEMANTICS =
  'directional linear motion blur: angle degrees 0..180 in image coordinates (0=horizontal, 90=vertical, positive rotates clockwise with y down); length integer 1..64 taps evenly spaced along unit direction (cos,sin) from -(length-1)/2 to +(length-1)/2 pixels; each tap sampled with bilinear interpolation over premultiplied RGBA (alpha=0 hidden RGB never read), clamp/replicate border coordinates; tap values averaged equally and unpremultiplied at output (alpha=0 clears RGB); length=1 preserves visible RGBA bytes (clears hidden RGB at alpha=0); output sanitized PNG; not a region/box blur and not a secure privacy redaction tool; complexity=width*height*length*4 <=128,000,000'

export interface MotionConfig {
  angle: number
  length: number
}

export interface MotionOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface MotionReport {
  width: number
  height: number
  angle: number
  length: number
  totalPixels: number
  operations: number
  premultipliedAlpha: boolean
  semantics: string
}

export interface MotionResult extends MotionReport {
  data: Uint8ClampedArray
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function isAngle(value: number): boolean {
  return Number.isFinite(value) && value >= MIN_MOTION_ANGLE && value <= MAX_MOTION_ANGLE
}

function isLength(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_MOTION_LENGTH && value <= MAX_MOTION_LENGTH
}

export function normalizeMotionConfig(input: unknown, base: MotionConfig = DEFAULT_MOTION_CONFIG): { config: MotionConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.angle !== undefined) {
    const value = toNumber(patch.angle)
    if (isAngle(value)) config.angle = value
    else warnings.push({ field: 'angle', reason: `expected-number-${MIN_MOTION_ANGLE}-${MAX_MOTION_ANGLE}` })
  }
  if (patch.length !== undefined) {
    const value = toNumber(patch.length)
    if (isLength(value)) config.length = value
    else warnings.push({ field: 'length', reason: `expected-integer-${MIN_MOTION_LENGTH}-${MAX_MOTION_LENGTH}` })
  }
  return { config, warnings }
}

export function parseMotionConfig(input: unknown): MotionConfig {
  if (input == null) return { ...DEFAULT_MOTION_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('MOTION-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: MotionConfig = { ...DEFAULT_MOTION_CONFIG }
  if (patch.angle !== undefined) {
    const value = toNumber(patch.angle)
    if (!isAngle(value)) throw new E('MOTION-1001', `angle must be a number ${MIN_MOTION_ANGLE}..${MAX_MOTION_ANGLE}`)
    config.angle = value
  }
  if (patch.length !== undefined) {
    const value = toNumber(patch.length)
    if (!isLength(value)) throw new E('MOTION-1001', `length must be an integer ${MIN_MOTION_LENGTH}..${MAX_MOTION_LENGTH}`)
    config.length = value
  }
  return config
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value
}

/** Directional linear motion blur with premultiplied-alpha bilinear taps and replicate borders. */
export async function motionBlurPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: unknown = DEFAULT_MOTION_CONFIG,
  options: MotionOptions = {},
): Promise<MotionResult> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new E('MOTION-1001', 'invalid dimensions')
  if (width > MAX_MOTION_EDGE || height > MAX_MOTION_EDGE || width * height > MAX_MOTION_PIXELS) throw new E('MOTION-1004', 'pixel limit exceeded')
  if (data.length < width * height * 4) throw new E('MOTION-1001', 'invalid pixel buffer')
  const config = parseMotionConfig(rawConfig)
  const totalPixels = width * height
  const operations = totalPixels * config.length * MOTION_OPERATION_FACTOR
  if (!Number.isFinite(operations) || operations > MAX_MOTION_OPERATIONS) throw new E('MOTION-1004', 'complexity limit exceeded')
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('MOTION-9001', 'cancelled')
  }
  const yieldPoint = async () => {
    check()
    await yieldEvery()
    check()
  }
  const output = new Uint8ClampedArray(totalPixels * 4)
  if (config.length === 1) {
    for (let y = 0; y < height; y += 1) {
      if (y > 0 && y % 16 === 0) await yieldPoint()
      const row = y * width
      for (let x = 0; x < width; x += 1) {
        const at = (row + x) * 4
        const alpha = data[at + 3]
        if (alpha === 0) continue
        output[at] = data[at]
        output[at + 1] = data[at + 1]
        output[at + 2] = data[at + 2]
        output[at + 3] = alpha
      }
    }
    check()
    return {
      data: output, width, height, angle: config.angle, length: config.length,
      totalPixels, operations, premultipliedAlpha: true, semantics: MOTION_SEMANTICS,
    }
  }
  const radians = (config.angle * Math.PI) / 180
  const dx = Math.cos(radians)
  const dy = Math.sin(radians)
  const half = (config.length - 1) / 2
  const taps: Array<[number, number]> = []
  for (let k = 0; k < config.length; k += 1) {
    const t = k - half
    taps.push([t * dx, t * dy])
  }
  const sample = (sx: number, sy: number, out: Float64Array): void => {
    const x0 = Math.floor(sx)
    const y0 = Math.floor(sy)
    const fx = sx - x0
    const fy = sy - y0
    const x1 = x0 + 1 < width ? x0 + 1 : width - 1
    const y1 = y0 + 1 < height ? y0 + 1 : height - 1
    const w00 = (1 - fx) * (1 - fy)
    const w10 = fx * (1 - fy)
    const w01 = (1 - fx) * fy
    const w11 = fx * fy
    for (let i = 0; i < 4; i += 1) out[i] = 0
    const corners: Array<[number, number, number]> = [
      [x0, y0, w00],
      [x1, y0, w10],
      [x0, y1, w01],
      [x1, y1, w11],
    ]
    for (const [cx, cy, weight] of corners) {
      if (weight === 0) continue
      const at = (cy * width + cx) * 4
      const alpha = data[at + 3]
      if (alpha === 0) continue
      out[0] += data[at] * alpha * weight
      out[1] += data[at + 1] * alpha * weight
      out[2] += data[at + 2] * alpha * weight
      out[3] += alpha * weight
    }
  }
  const accum = new Float64Array(4)
  for (let y = 0; y < height; y += 1) {
    if (y > 0 && y % 16 === 0) await yieldPoint()
    const row = y * width
    for (let x = 0; x < width; x += 1) {
      let sumR = 0
      let sumG = 0
      let sumB = 0
      let sumA = 0
      for (const [tx, ty] of taps) {
        const sx = clamp(x + tx, 0, width - 1)
        const sy = clamp(y + ty, 0, height - 1)
        sample(sx, sy, accum)
        sumR += accum[0]
        sumG += accum[1]
        sumB += accum[2]
        sumA += accum[3]
      }
      if (sumA <= 0) continue
      const at = (row + x) * 4
      const alphaOut = clamp(Math.round(sumA / config.length), 0, 255)
      if (alphaOut === 0) continue
      output[at] = clamp(Math.round(sumR / sumA), 0, 255)
      output[at + 1] = clamp(Math.round(sumG / sumA), 0, 255)
      output[at + 2] = clamp(Math.round(sumB / sumA), 0, 255)
      output[at + 3] = alphaOut
    }
  }
  check()
  return {
    data: output, width, height, angle: config.angle, length: config.length,
    totalPixels, operations, premultipliedAlpha: true, semantics: MOTION_SEMANTICS,
  }
}
