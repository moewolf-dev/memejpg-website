import type { ConfigWarning } from './exif'

export type ColorBlindnessType = 'protanopia' | 'deuteranopia' | 'tritanopia' | 'achromatopsia'

export interface ColorblindConfig {
  type: ColorBlindnessType
  anomalize: boolean
}

export const COLORBLIND_TYPES: ColorBlindnessType[] = ['protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia']

export const DEFAULT_COLORBLIND_CONFIG: ColorblindConfig = { type: 'deuteranopia', anomalize: false }

export function normalizeColorblindConfig(
  input: unknown,
  base: ColorblindConfig = DEFAULT_COLORBLIND_CONFIG,
): { config: ColorblindConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.type !== undefined) {
    if (COLORBLIND_TYPES.includes(patch.type as ColorBlindnessType)) config.type = patch.type as ColorBlindnessType
    else warnings.push({ field: 'type', reason: 'expected-known-type' })
  }
  if (patch.anomalize !== undefined) {
    if (typeof patch.anomalize === 'boolean') config.anomalize = patch.anomalize
    else warnings.push({ field: 'anomalize', reason: 'expected-boolean' })
  }
  return { config, warnings }
}

// Brettel–Viénot–Mollon dichromacy simulation. Coefficients match
// @cantoo/color-blindness 1.0.5 (MIT, commit 986d221f0226ac8de5fb9bcdce0e9af529877188),
// including its v1.0.5 deuteranopia mapping through the `custom` confusion axis
// (verified against the package output for the fixed colour set in the unit test).
const RGB_TO_XYZ = [
  0.41242371206635076, 0.21265606784927693, 0.019331987577444885,
  0.3575793401363035, 0.715157818248362, 0.11919267420354762,
  0.1804662232369621, 0.0721864539171564, 0.9504491124870351,
]
const XYZ_TO_RGB = [
  3.240712470389558, -0.969259258688888, 0.05563600315398933,
  -1.5372626602963142, 1.875996969313966, -0.2039948802843549,
  -0.49857440415943116, 0.041556132211625726, 1.0570636917433989,
]
const AXES: Record<Exclude<ColorBlindnessType, 'achromatopsia'>, [number, number, number, number]> = {
  protanopia: [0.7465, 0.2535, 1.273463, -0.073894],
  deuteranopia: [0.735, 0.265, -1.059259, 1.026914],
  tritanopia: [0.1748, 0, 0.062921, 0.292119],
}

const LIN = new Float64Array(256)
for (let index = 0; index < 256; index += 1) {
  const value = index / 255
  LIN[index] = value > 0.04045 ? Math.pow((value + 0.055) / 1.055, 2.4) : value / 12.92
}

function gammaOut(value: number): number {
  if (value <= 0) return 0
  if (value >= 1) return 1
  return value <= 0.0031308 ? 12.92 * value : 1.055 * Math.pow(value, 1 / 2.4) - 0.055
}

function rgbToXyz(r: number, g: number, b: number): [number, number, number] {
  return [
    r * RGB_TO_XYZ[0] + g * RGB_TO_XYZ[3] + b * RGB_TO_XYZ[6],
    r * RGB_TO_XYZ[1] + g * RGB_TO_XYZ[4] + b * RGB_TO_XYZ[7],
    r * RGB_TO_XYZ[2] + g * RGB_TO_XYZ[5] + b * RGB_TO_XYZ[8],
  ]
}

function xyzToRgb(x: number, y: number, z: number): [number, number, number] {
  const r = x * XYZ_TO_RGB[0] + y * XYZ_TO_RGB[3] + z * XYZ_TO_RGB[6]
  const g = x * XYZ_TO_RGB[1] + y * XYZ_TO_RGB[4] + z * XYZ_TO_RGB[7]
  const b = x * XYZ_TO_RGB[2] + y * XYZ_TO_RGB[5] + z * XYZ_TO_RGB[8]
  return [Math.round(gammaOut(r) * 255), Math.round(gammaOut(g) * 255), Math.round(gammaOut(b) * 255)]
}

const clampByte = (value: number): number => Math.max(0, Math.min(255, Number.isFinite(value) ? Math.round(value) : 0))

/** Simulates one opaque RGB pixel and returns 8-bit RGB channels. */
export function simulateColor(r: number, g: number, b: number, config: ColorblindConfig): [number, number, number] {
  const red = Math.max(0, Math.min(255, Math.round(r)))
  const green = Math.max(0, Math.min(255, Math.round(g)))
  const blue = Math.max(0, Math.min(255, Math.round(b)))

  if (config.type === 'achromatopsia') {
    const gray = Math.round(red * 0.212656 + green * 0.715158 + blue * 0.072186)
    if (!config.anomalize) return [gray, gray, gray]
    const mix = (simulated: number, original: number) => clampByte((1.75 * simulated + original) / 2.75)
    return [mix(gray, red), mix(gray, green), mix(gray, blue)]
  }

  const [axisX, axisY, axisM, axisI] = AXES[config.type]
  const [tx, ty, tz] = rgbToXyz(LIN[red], LIN[green], LIN[blue])
  const sum = tx + ty + tz
  const x = sum === 0 ? 0 : tx / sum
  const y = sum === 0 ? 0 : ty / sum

  const slope = (y - axisY) / (x - axisX)
  const intercept = y - x * slope
  const crossX = (axisI - intercept) / (slope - axisM)
  const crossY = slope * crossX + intercept
  const sx = (crossX * ty) / crossY
  const sy = ty
  const sz = ((1 - crossX - crossY) * ty) / crossY

  let lr = sx * XYZ_TO_RGB[0] + sy * XYZ_TO_RGB[3] + sz * XYZ_TO_RGB[6]
  let lg = sx * XYZ_TO_RGB[1] + sy * XYZ_TO_RGB[4] + sz * XYZ_TO_RGB[7]
  let lb = sx * XYZ_TO_RGB[2] + sy * XYZ_TO_RGB[5] + sz * XYZ_TO_RGB[8]

  const nx = (0.312713 * ty) / 0.329016
  const nz = (0.358271 * ty) / 0.329016
  const dx = nx - sx
  const dz = nz - sz
  const dr = dx * XYZ_TO_RGB[0] + dz * XYZ_TO_RGB[6]
  const dg = dx * XYZ_TO_RGB[1] + dz * XYZ_TO_RGB[7]
  const db = dx * XYZ_TO_RGB[2] + dz * XYZ_TO_RGB[8]
  const adjust = (linear: number, delta: number): number => {
    if (delta === 0) return 0
    const value = ((linear < 0 ? 0 : 1) - linear) / delta
    return value > 1 || value < 0 ? 0 : value
  }
  const maxAdjust = Math.max(adjust(lr, dr), adjust(lg, dg), adjust(lb, db))
  lr += maxAdjust * dr
  lg += maxAdjust * dg
  lb += maxAdjust * db

  const [fx, fy, fz] = rgbToXyz(lr, lg, lb)
  const [simR, simG, simB] = xyzToRgb(fx, fy, fz)
  if (!config.anomalize) return [clampByte(simR), clampByte(simG), clampByte(simB)]
  const mix = (simulated: number, original: number) => clampByte((1.75 * simulated + original) / 2.75)
  return [mix(simR, red), mix(simG, green), mix(simB, blue)]
}

/** Returns a new RGBA buffer with RGB simulated and alpha preserved. */
export function simulateRgba(
  data: Uint8ClampedArray | Uint8Array,
  config: ColorblindConfig,
): Uint8ClampedArray {
  const output = new Uint8ClampedArray(data.length)
  for (let at = 0; at < data.length; at += 4) {
    const [r, g, b] = simulateColor(data[at], data[at + 1], data[at + 2], config)
    output[at] = r
    output[at + 1] = g
    output[at + 2] = b
    output[at + 3] = data[at + 3] ?? 255
  }
  return output
}
