/** Compact Vuetify color utility surface used by the bundled components (same formulas). */
export function isCssColor(color: unknown): boolean {
  return !!color && typeof color === 'string' && /^(#|var\(--|(rgb|hsl)a?\()/.test(color)
}
export function isParsableColor(color: unknown): boolean {
  return isCssColor(color) && !/^((rgb|hsl)a?\()?var\(--/.test(String(color))
}
function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}
function pad(s: string): string {
  return ('00'.substr(0, 2 - s.length) + s).toUpperCase()
}
function parseHex(hex: string): string {
  if (hex.startsWith('#')) hex = hex.slice(1)
  hex = hex.replace(/([^0-9a-f])/gi, 'F')
  if (hex.length === 3 || hex.length === 4) hex = hex.split('').map((x) => x + x).join('')
  if (hex.length !== 6) hex = (hex.length < 6 ? hex + 'F'.repeat(6 - hex.length) : hex + 'FF').slice(0, 8)
  return hex
}
export interface Rgba { r: number; g: number; b: number; a?: number }
export type ColorInput = number | string | Rgba | { h: number; s: number; l: number; a?: number } | { h: number; s: number; v: number; a?: number }
function hsvToRgb(h: number, s: number, v: number, a?: number): Rgba {
  const f = (n: number) => {
    const k = (n + h / 60) % 6
    return Math.round((v - v * s * Math.max(Math.min(k, 4 - k, 1), 0)) * 255)
  }
  return { r: f(5), g: f(3), b: f(1), a }
}
export function parseColor(color: ColorInput): Rgba {
  if (typeof color === 'number') return { r: (color & 0xff0000) >> 16, g: (color & 0xff00) >> 8, b: color & 0xff }
  if (typeof color === 'object' && color) {
    if ('r' in color) return color
    if ('l' in color) {
      const v = color.l + color.s * Math.min(color.l, 1 - color.l)
      return hsvToRgb(color.h, v === 0 ? 0 : 2 - (2 * color.l) / v, v, color.a)
    }
    return hsvToRgb(color.h, color.s, color.v, color.a)
  }
  const raw = (color as string).trim()
  const m = /^rgba?\(([^)]+)\)$/i.exec(raw)
  if (m) {
    const parts = m[1].split(/[,\s/]+/).filter(Boolean).map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : parseFloat(v)))
    return parts.length >= 4 ? { r: parts[0], g: parts[1], b: parts[2], a: parts[3] } : { r: parts[0], g: parts[1], b: parts[2] }
  }
  const hex = parseHex(raw)
  const r = parseInt(hex.slice(0, 2), 16)
  const g = parseInt(hex.slice(2, 4), 16)
  const b = parseInt(hex.slice(4, 6), 16)
  return hex.length === 8 ? { r, g, b, a: parseInt(hex.slice(6, 8), 16) / 255 } : { r, g, b }
}
export function RGBtoHex({ r, g, b, a }: { r: number; g: number; b: number; a?: number }): string {
  return `#${[pad(r.toString(16)), pad(g.toString(16)), pad(b.toString(16)), a !== undefined ? pad(Math.round(a * 255).toString(16)) : ''].join('')}`
}
const srgbToXYZ = (r: number, g: number, b: number): [number, number, number] => {
  const t = (c: number) => {
    const v = c / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  const rr = t(r)
  const gg = t(g)
  const bb = t(b)
  return [0.4124 * rr + 0.3576 * gg + 0.1805 * bb, 0.2126 * rr + 0.7152 * gg + 0.0722 * bb, 0.0193 * rr + 0.1192 * gg + 0.9505 * bb]
}
const xyzToSRGB = (x: number, y: number, z: number): { r: number; g: number; b: number } => {
  const t = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)
  const rgb = [3.2406 * x - 1.5372 * y - 0.4986 * z, -0.9689 * x + 1.8758 * y + 0.0415 * z, 0.0557 * x - 0.204 * y + 1.057 * z]
  return { r: Math.round(clamp(t(rgb[0]), 0, 1) * 255), g: Math.round(clamp(t(rgb[1]), 0, 1) * 255), b: Math.round(clamp(t(rgb[2]), 0, 1) * 255) }
}
const delta = 0.20689655172413793
const cLabF = (t: number) => (t > delta ** 3 ? Math.cbrt(t) : t / (3 * delta ** 2) + 4 / 29)
const cLabR = (t: number) => (t > delta ? t ** 3 : 3 * delta ** 2 * (t - 4 / 29))
function shift(color: { r: number; g: number; b: number }, amount: number): { r: number; g: number; b: number } {
  const xyz = srgbToXYZ(color.r, color.g, color.b)
  const ty = cLabF(xyz[1])
  const lab = [116 * ty - 16 + amount * 10, 500 * (cLabF(xyz[0] / 0.95047) - ty), 200 * (ty - cLabF(xyz[2] / 1.08883))]
  const ln = (lab[0] + 16) / 116
  return xyzToSRGB(cLabR(ln + lab[1] / 500) * 0.95047, cLabR(ln), cLabR(ln - lab[2] / 200) * 1.08883)
}
export function lighten(color: { r: number; g: number; b: number }, amount: number) {
  return shift(color, amount)
}
export function darken(color: { r: number; g: number; b: number }, amount: number) {
  return shift(color, -amount)
}
export function getLuma(color: ColorInput): number {
  const rgb = parseColor(color)
  return srgbToXYZ(rgb.r, rgb.g, rgb.b)[1]
}
function apca(text: { r: number; g: number; b: number }, bg: { r: number; g: number; b: number }): number {
  const mainTRC = 2.4
  const lin = (c: { r: number; g: number; b: number }) => (c.r / 255) ** mainTRC * 0.2126729 + (c.g / 255) ** mainTRC * 0.7151522 + (c.b / 255) ** mainTRC * 0.072175
  let yt = lin(text)
  let yb = lin(bg)
  if (yt <= 0.03) yt += (0.03 - yt) ** 1.45
  if (yb <= 0.03) yb += (0.03 - yb) ** 1.45
  if (Math.abs(yb - yt) < 0.0005) return 0
  let out = 0
  if (yb > yt) {
    const sapc = (yb ** 0.55 - yt ** 0.58) * 1.25
    out = sapc < 0.001 ? 0 : sapc < 0.078 ? sapc - sapc * 12.82051282051282 * 0.06 : sapc - 0.06
  } else {
    const sapc = (yb ** 0.62 - yt ** 0.57) * 1.25
    out = sapc > -0.001 ? 0 : sapc > -0.078 ? sapc - sapc * 12.82051282051282 * 0.06 : sapc + 0.06
  }
  return out * 100
}
export function getForeground(color: ColorInput): string {
  const black = Math.abs(apca(parseColor(0), parseColor(color)))
  const white = Math.abs(apca(parseColor(0xffffff), parseColor(color)))
  return white > Math.min(black, 50) ? '#fff' : '#000'
}
