import { ToolkitError } from './errors'
import type { ConfigWarning } from './exif'

export interface BlurhashConfig {
  componentX: number
  componentY: number
}

export const DEFAULT_BLURHASH_CONFIG: BlurhashConfig = { componentX: 4, componentY: 3 }

export function normalizeBlurhashConfig(
  input: unknown,
  base: BlurhashConfig = DEFAULT_BLURHASH_CONFIG,
): { config: BlurhashConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  for (const key of ['componentX', 'componentY'] as const) {
    if (patch[key] === undefined) continue
    const value = Number(patch[key])
    if (!Number.isFinite(value)) {
      warnings.push({ field: key, reason: 'expected-number' })
    } else {
      const clamped = Math.min(9, Math.max(1, Math.round(value)))
      if (clamped !== value) warnings.push({ field: key, reason: 'clamped-1-9' })
      config[key] = clamped
    }
  }
  return { config, warnings }
}

// BlurHash base83 alphabet and sRGB transfer helpers (woltapp/blurhash spec; independent TS implementation).
const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%*+,-.:;=?@[]^_{|}~'

function encode83(value: number, length: number): string {
  let result = ''
  for (let index = 1; index <= length; index += 1) {
    const digit = (Math.floor(value) / Math.pow(83, length - index)) % 83
    result += ALPHABET[Math.floor(digit)]
  }
  return result
}

function decode83(text: string): number {
  let value = 0
  for (let index = 0; index < text.length; index += 1) {
    const digit = ALPHABET.indexOf(text[index])
    if (digit < 0) throw new ToolkitError('BLUR-1001', 'invalid BlurHash character')
    value = value * 83 + digit
  }
  return value
}

function toLinear(value: number): number {
  const v = value / 255
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
}

function fromLinear(value: number): number {
  const v = Math.max(0, Math.min(1, value))
  return v <= 0.0031308 ? Math.trunc(v * 12.92 * 255 + 0.5) : Math.trunc((1.055 * Math.pow(v, 0.4166666666666667) - 0.055) * 255 + 0.5)
}

function signPow(value: number, exponent: number): number {
  return Math.sign(value) * Math.pow(Math.abs(value), exponent)
}

function encodeDC(r: number, g: number, b: number): number {
  return (fromLinear(r) << 16) + (fromLinear(g) << 8) + fromLinear(b)
}

function encodeAC(r: number, g: number, b: number, maximum: number): number {
  const quant = (value: number) =>
    Math.floor(Math.max(0, Math.min(18, Math.floor(signPow(value / maximum, 0.5) * 9 + 9.5))))
  return quant(r) * 19 * 19 + quant(g) * 19 + quant(b)
}

export function encodeBlurhash(
  pixels: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  componentX: number,
  componentY: number,
): string {
  if (!Number.isInteger(componentX) || !Number.isInteger(componentY) || componentX < 1 || componentX > 9 || componentY < 1 || componentY > 9) {
    throw new ToolkitError('BLUR-1001', 'BlurHash components must be integers between 1 and 9')
  }
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width * height * 4 !== pixels.length) {
    throw new ToolkitError('BLUR-1001', 'pixel buffer dimensions do not match')
  }
  const components: Array<[number, number, number]> = []
  const area = width * height
  for (let cy = 0; cy < componentY; cy += 1) {
    for (let cx = 0; cx < componentX; cx += 1) {
      const factor = cx === 0 && cy === 0 ? 1 : 2
      let sr = 0
      let sg = 0
      let sb = 0
      for (let x = 0; x < width; x += 1) {
        for (let y = 0; y < height; y += 1) {
          const basis = factor * Math.cos((Math.PI * cx * x) / width) * Math.cos((Math.PI * cy * y) / height)
          const at = (y * width + x) * 4
          sr += basis * toLinear(pixels[at])
          sg += basis * toLinear(pixels[at + 1])
          sb += basis * toLinear(pixels[at + 2])
        }
      }
      components.push([sr / area, sg / area, sb / area])
    }
  }
  const dc = components[0]
  const ac = components.slice(1)
  let hash = encode83(componentX - 1 + (componentY - 1) * 9, 1)
  let maximum = 1
  if (ac.length > 0) {
    const peak = Math.max(...ac.map((value) => Math.max(value[0], value[1], value[2])))
    const quant = Math.floor(Math.max(0, Math.min(82, Math.floor(peak * 166 - 0.5))))
    maximum = (quant + 1) / 166
    hash += encode83(quant, 1)
  } else {
    hash += encode83(0, 1)
  }
  hash += encode83(encodeDC(dc[0], dc[1], dc[2]), 4)
  for (const value of ac) hash += encode83(encodeAC(value[0], value[1], value[2], maximum), 2)
  return hash
}

export function decodeBlurhash(hash: string, width: number, height: number): Uint8ClampedArray {
  if (typeof hash !== 'string' || hash.length < 6) throw new ToolkitError('BLUR-1001', 'BlurHash must be at least 6 characters')
  const sizeFlag = decode83(hash[0])
  const numY = Math.floor(sizeFlag / 9) + 1
  const numX = (sizeFlag % 9) + 1
  if (hash.length !== 4 + 2 * numX * numY) throw new ToolkitError('BLUR-1001', 'BlurHash length mismatch')
  const maxAC = (decode83(hash[1]) + 1) / 166
  const colors: Array<[number, number, number]> = []
  for (let index = 0; index < numX * numY; index += 1) {
    if (index === 0) {
      const value = decode83(hash.substring(2, 6))
      colors.push([toLinear(value >> 16), toLinear((value >> 8) & 255), toLinear(value & 255)])
    } else {
      const value = decode83(hash.substring(4 + index * 2, 6 + index * 2))
      const r = Math.floor(value / 361)
      const g = Math.floor(value / 19) % 19
      const b = value % 19
      colors.push([signPow((r - 9) / 9, 2) * maxAC, signPow((g - 9) / 9, 2) * maxAC, signPow((b - 9) / 9, 2) * maxAC])
    }
  }
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new ToolkitError('BLUR-1001', 'invalid decode dimensions')
  }
  const output = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let r = 0
      let g = 0
      let b = 0
      for (let cy = 0; cy < numY; cy += 1) {
        for (let cx = 0; cx < numX; cx += 1) {
          const basis = Math.cos((Math.PI * x * cx) / width) * Math.cos((Math.PI * y * cy) / height)
          const color = colors[cx + cy * numX]
          r += color[0] * basis
          g += color[1] * basis
          b += color[2] * basis
        }
      }
      const at = (y * width + x) * 4
      output[at] = fromLinear(r)
      output[at + 1] = fromLinear(g)
      output[at + 2] = fromLinear(b)
      output[at + 3] = 255
    }
  }
  return output
}
