import { ToolkitError as E } from './errors'

export const THUMBHASH_SAMPLE_EDGE = 100
export const THUMBHASH_PREVIEW_EDGE = 32
export const MAX_THUMBHASH_SOURCE_EDGE = 4096
export const MAX_THUMBHASH_SOURCE_PIXELS = 4_000_000
export const MAX_THUMBHASH_OPERATIONS = 128_000_000
export const MAX_THUMBHASH_HASH_BYTES = 35
export const THUMBHASH_SEMANTICS =
  'independent pure-TypeScript ThumbHash codec compatible with evanw/thumbhash 0.1.1 binary format and DCT math: source RGBA (straight alpha) is area-averaged with premultiplied-alpha weights down to <=100 px on the longest edge (no upscaling); averages use alpha-weighted RGB and detection hasAlpha when average alpha < 1; converts composited LPQA (luma, yellow-blue, red-green, alpha) with limited luminance grid (luma 7 non-alpha or 5 alpha limited by aspect, max 3; P/Q 3x3 triangular; A 5x5 triangular only with alpha) and encodes DC/AC coefficients into the 5/6-byte header + 4-bit packed AC nibbles (5..35 bytes); decode renders a 32px-long-edge placeholder from the same coefficients with saturation boost on P/Q and returns average RGBA and approximate aspect ratio; Base64 strict encode/decode and JSON/PNG preview outputs; errors THASH-*; no BlurHash re-labeling and no runtime dependency'

export interface ThumbHashConfig {
  [key: string]: never
}

export interface ThumbHashDecoded {
  w: number
  h: number
  rgba: Uint8Array
}

export interface ThumbHashAverage {
  r: number
  g: number
  b: number
  a: number
}

export interface ThumbHashOptions {
  shouldCancel?: () => boolean
}

export interface ThumbHashReport {
  width: number
  height: number
  sampleWidth: number
  sampleHeight: number
  previewWidth: number
  previewHeight: number
  hashBytes: number
  hashBase64: string
  hashHex: string
  hasAlpha: boolean
  average: ThumbHashAverage
  approximateAspectRatio: number
  operations: number
  semantics: string
}

export interface ThumbHashResult {
  hash: Uint8Array
  preview: ThumbHashDecoded
  report: ThumbHashReport
}

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const BASE64_PATTERN = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/

export function bytesToBase64(bytes: Uint8Array): string {
  let output = ''
  for (let index = 0; index < bytes.length; index += 3) {
    const a = bytes[index]
    const b = index + 1 < bytes.length ? bytes[index + 1] : 0
    const c = index + 2 < bytes.length ? bytes[index + 2] : 0
    const triple = (a << 16) | (b << 8) | c
    output += BASE64_ALPHABET[(triple >> 18) & 63]
    output += BASE64_ALPHABET[(triple >> 12) & 63]
    output += index + 1 < bytes.length ? BASE64_ALPHABET[(triple >> 6) & 63] : '='
    output += index + 2 < bytes.length ? BASE64_ALPHABET[triple & 63] : '='
  }
  return output
}

export function base64ToBytes(text: string): Uint8Array {
  if (typeof text !== 'string' || text.length === 0 || text.length % 4 !== 0 || !BASE64_PATTERN.test(text)) {
    throw new E('THASH-1002', 'invalid Base64 ThumbHash')
  }
  const padding = text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0
  const output = new Uint8Array((text.length / 4) * 3 - padding)
  let cursor = 0
  for (let index = 0; index < text.length; index += 4) {
    const c0 = BASE64_ALPHABET.indexOf(text[index])
    const c1 = BASE64_ALPHABET.indexOf(text[index + 1])
    const c2 = text[index + 2] === '=' ? 0 : BASE64_ALPHABET.indexOf(text[index + 2])
    const c3 = text[index + 3] === '=' ? 0 : BASE64_ALPHABET.indexOf(text[index + 3])
    if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) throw new E('THASH-1002', 'invalid Base64 ThumbHash')
    const triple = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3
    if (cursor < output.length) output[cursor++] = (triple >> 16) & 255
    if (cursor < output.length) output[cursor++] = (triple >> 8) & 255
    if (cursor < output.length) output[cursor++] = triple & 255
  }
  return output
}

function bytesToHex(bytes: Uint8Array): string {
  let output = ''
  for (const byte of bytes) output += byte.toString(16).padStart(2, '0')
  return output
}

interface HeaderInfo {
  header24: number
  header16: number
  hasAlpha: boolean
  isLandscape: boolean
  lx: number
  ly: number
  pScale: number
  qScale: number
  lScale: number
  lDc: number
  pDc: number
  qDc: number
  aDc: number
  aScale: number
  acStart: number
  expectedLength: number
}

function triangularCoefficientCount(nx: number, ny: number): number {
  let count = 0
  for (let cy = 0; cy < ny; cy += 1) {
    for (let cx = cy ? 0 : 1; cx * ny < nx * (ny - cy); cx += 1) count += 1
  }
  return count
}

function inspectHeader(hash: Uint8Array): HeaderInfo {
  if (!(hash instanceof Uint8Array)) throw new E('THASH-1001', 'ThumbHash must be a Uint8Array')
  if (hash.length < 5 || hash.length > MAX_THUMBHASH_HASH_BYTES) throw new E('THASH-1002', 'ThumbHash length is invalid')
  const header24 = (hash[0] ?? 0) | ((hash[1] ?? 0) << 8) | ((hash[2] ?? 0) << 16)
  const header16 = (hash[3] ?? 0) | ((hash[4] ?? 0) << 8)
  const hasAlpha = ((header24 >>> 23) & 1) === 1
  const isLandscape = ((header16 >>> 15) & 1) === 1
  const rawX = header16 & 7
  const lx = Math.max(3, isLandscape ? (hasAlpha ? 5 : 7) : rawX)
  const ly = Math.max(3, isLandscape ? rawX : hasAlpha ? 5 : 7)
  const lCount = triangularCoefficientCount(lx, ly)
  const pqCount = triangularCoefficientCount(3, 3)
  const aCount = hasAlpha ? triangularCoefficientCount(5, 5) : 0
  const totalAc = lCount + pqCount * 2 + aCount
  const expectedLength = 5 + (hasAlpha ? 1 : 0) + Math.ceil(totalAc / 2)
  if (hash.length !== expectedLength) throw new E('THASH-1002', `ThumbHash length mismatch: expected ${expectedLength} bytes`)
  return {
    header24,
    header16,
    hasAlpha,
    isLandscape,
    lx,
    ly,
    lScale: ((header24 >>> 18) & 31) / 31,
    lDc: (header24 & 63) / 63,
    pDc: ((header24 >>> 6) & 63) / 31.5 - 1,
    qDc: ((header24 >>> 12) & 63) / 31.5 - 1,
    aDc: hasAlpha ? ((hash[5] ?? 0) & 15) / 15 : 1,
    aScale: hasAlpha ? (((hash[5] ?? 0) >> 4) & 15) / 15 : 0,
    pScale: ((header16 >>> 3) & 63) / 63,
    qScale: ((header16 >>> 9) & 63) / 63,
    acStart: hasAlpha ? 6 : 5,
    expectedLength,
  }
}

/** Area-average straight RGBA down to at most 100 px on the longest edge without upscaling. */
export function resizeRgbaForThumbHash(
  data: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  options: ThumbHashOptions = {},
): { data: Uint8ClampedArray; width: number; height: number; sourcePixels: number } {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new E('THASH-1002', 'invalid source dimensions')
  }
  if (width > MAX_THUMBHASH_SOURCE_EDGE || height > MAX_THUMBHASH_SOURCE_EDGE || width * height > MAX_THUMBHASH_SOURCE_PIXELS) {
    throw new E('THASH-1004', `image exceeds ${MAX_THUMBHASH_SOURCE_EDGE}px edge or ${MAX_THUMBHASH_SOURCE_PIXELS} pixels`)
  }
  if (!(data instanceof Uint8Array) && !(data instanceof Uint8ClampedArray)) throw new E('THASH-1001', 'pixel buffer must be a byte array')
  const sourcePixels = width * height
  if (data.length < sourcePixels * 4) throw new E('THASH-1002', 'pixel buffer is too short')
  if (width <= THUMBHASH_SAMPLE_EDGE && height <= THUMBHASH_SAMPLE_EDGE) {
    const copy = new Uint8ClampedArray(sourcePixels * 4)
    copy.set(data.subarray(0, sourcePixels * 4))
    return { data: copy, width, height, sourcePixels }
  }
  const scale = THUMBHASH_SAMPLE_EDGE / Math.max(width, height)
  const targetWidth = Math.max(1, Math.min(THUMBHASH_SAMPLE_EDGE, Math.round(width * scale)))
  const targetHeight = Math.max(1, Math.min(THUMBHASH_SAMPLE_EDGE, Math.round(height * scale)))
  const output = new Uint8ClampedArray(targetWidth * targetHeight * 4)
  const scaleX = width / targetWidth
  const scaleY = height / targetHeight
  for (let ty = 0; ty < targetHeight; ty += 1) {
    if ((ty & 7) === 0 && options.shouldCancel?.()) throw new E('THASH-9001', 'cancelled')
    const y0 = ty * scaleY
    const y1 = (ty + 1) * scaleY
    const syStart = Math.floor(y0)
    const syEnd = Math.min(height, Math.ceil(y1))
    for (let tx = 0; tx < targetWidth; tx += 1) {
      const x0 = tx * scaleX
      const x1 = (tx + 1) * scaleX
      const sxStart = Math.floor(x0)
      const sxEnd = Math.min(width, Math.ceil(x1))
      let totalWeight = 0
      let sumAlpha = 0
      let sumR = 0
      let sumG = 0
      let sumB = 0
      for (let sy = syStart; sy < syEnd; sy += 1) {
        const wy = Math.min(y1, sy + 1) - Math.max(y0, sy)
        if (wy <= 0) continue
        const rowBase = sy * width
        for (let sx = sxStart; sx < sxEnd; sx += 1) {
          const wx = Math.min(x1, sx + 1) - Math.max(x0, sx)
          if (wx <= 0) continue
          const weight = wx * wy
          const at = (rowBase + sx) * 4
          const alpha = data[at + 3]
          const alphaWeight = weight * alpha
          totalWeight += weight
          sumAlpha += alphaWeight
          sumR += data[at] * alphaWeight
          sumG += data[at + 1] * alphaWeight
          sumB += data[at + 2] * alphaWeight
        }
      }
      const to = (ty * targetWidth + tx) * 4
      if (totalWeight > 0 && sumAlpha > 0) {
        output[to] = Math.round(sumR / sumAlpha)
        output[to + 1] = Math.round(sumG / sumAlpha)
        output[to + 2] = Math.round(sumB / sumAlpha)
        output[to + 3] = Math.round(sumAlpha / totalWeight)
      } else {
        output[to] = 0
        output[to + 1] = 0
        output[to + 2] = 0
        output[to + 3] = 0
      }
    }
  }
  return { data: output, width: targetWidth, height: targetHeight, sourcePixels }
}

interface EncodedChannel {
  dc: number
  ac: number[]
  scale: number
}

function encodeChannel(channel: Float64Array, width: number, height: number, nx: number, ny: number): EncodedChannel {
  let dc = 0
  const ac: number[] = []
  let scale = 0
  const cosX = new Float64Array(width)
  const area = width * height
  for (let cy = 0; cy < ny; cy += 1) {
    for (let cx = 0; cx * ny < nx * (ny - cy); cx += 1) {
      for (let x = 0; x < width; x += 1) cosX[x] = Math.cos((Math.PI / width) * cx * (x + 0.5))
      let sum = 0
      for (let y = 0; y < height; y += 1) {
        const fy = Math.cos((Math.PI / height) * cy * (y + 0.5))
        const rowBase = y * width
        for (let x = 0; x < width; x += 1) sum += channel[rowBase + x] * cosX[x] * fy
      }
      sum /= area
      if (cx !== 0 || cy !== 0) {
        ac.push(sum)
        scale = Math.max(scale, Math.abs(sum))
      } else {
        dc = sum
      }
    }
  }
  if (scale) {
    for (let index = 0; index < ac.length; index += 1) ac[index] = 0.5 + (0.5 / scale) * ac[index]
  }
  return { dc, ac, scale }
}

/** Encode straight RGBA (at most 100x100) into the official ThumbHash byte format. */
export function rgbaToThumbHash(width: number, height: number, rgba: Uint8Array | Uint8ClampedArray): Uint8Array {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 100 || height > 100) {
    throw new E('THASH-1002', `${width}x${height} does not fit in 100x100`)
  }
  if (!(rgba instanceof Uint8Array) && !(rgba instanceof Uint8ClampedArray)) throw new E('THASH-1001', 'pixel buffer must be a byte array')
  const pixelCount = width * height
  if (rgba.length < pixelCount * 4) throw new E('THASH-1002', 'pixel buffer is too short')
  let averageR = 0
  let averageG = 0
  let averageB = 0
  let averageA = 0
  for (let index = 0; index < pixelCount; index += 1) {
    const at = index * 4
    const alpha = rgba[at + 3] / 255
    averageR += (alpha / 255) * rgba[at]
    averageG += (alpha / 255) * rgba[at + 1]
    averageB += (alpha / 255) * rgba[at + 2]
    averageA += alpha
  }
  if (averageA) {
    averageR /= averageA
    averageG /= averageA
    averageB /= averageA
  }
  const hasAlpha = averageA < pixelCount
  const lLimit = hasAlpha ? 5 : 7
  const lx = Math.max(1, Math.round((lLimit * width) / Math.max(width, height)))
  const ly = Math.max(1, Math.round((lLimit * height) / Math.max(width, height)))
  const luma = new Float64Array(pixelCount)
  const yellowBlue = new Float64Array(pixelCount)
  const redGreen = new Float64Array(pixelCount)
  const alphaChannel = new Float64Array(pixelCount)
  for (let index = 0; index < pixelCount; index += 1) {
    const at = index * 4
    const alpha = rgba[at + 3] / 255
    const r = averageR * (1 - alpha) + (alpha / 255) * rgba[at]
    const g = averageG * (1 - alpha) + (alpha / 255) * rgba[at + 1]
    const b = averageB * (1 - alpha) + (alpha / 255) * rgba[at + 2]
    luma[index] = (r + g + b) / 3
    yellowBlue[index] = (r + g) / 2 - b
    redGreen[index] = r - g
    alphaChannel[index] = alpha
  }
  const lEncoded = encodeChannel(luma, width, height, Math.max(3, lx), Math.max(3, ly))
  const pEncoded = encodeChannel(yellowBlue, width, height, 3, 3)
  const qEncoded = encodeChannel(redGreen, width, height, 3, 3)
  const aEncoded = hasAlpha ? encodeChannel(alphaChannel, width, height, 5, 5) : { dc: 0, ac: [] as number[], scale: 0 }
  const isLandscape = width > height
  const header24 =
    Math.round(63 * lEncoded.dc) |
    (Math.round(31.5 + 31.5 * pEncoded.dc) << 6) |
    (Math.round(31.5 + 31.5 * qEncoded.dc) << 12) |
    (Math.round(31 * lEncoded.scale) << 18) |
    ((hasAlpha ? 1 : 0) << 23)
  const header16 =
    (isLandscape ? ly : lx) |
    (Math.round(63 * pEncoded.scale) << 3) |
    (Math.round(63 * qEncoded.scale) << 9) |
    ((isLandscape ? 1 : 0) << 15)
  const totalAc = lEncoded.ac.length + pEncoded.ac.length + qEncoded.ac.length + (hasAlpha ? aEncoded.ac.length : 0)
  const hash = new Uint8Array(5 + (hasAlpha ? 1 : 0) + Math.ceil(totalAc / 2))
  hash[0] = header24 & 255
  hash[1] = (header24 >> 8) & 255
  hash[2] = (header24 >> 16) & 255
  hash[3] = header16 & 255
  hash[4] = (header16 >> 8) & 255
  let acStart = 5
  if (hasAlpha) {
    hash[5] = Math.round(15 * aEncoded.dc) | (Math.round(15 * aEncoded.scale) << 4)
    acStart = 6
  }
  let acIndex = 0
  const coefficients = hasAlpha ? [lEncoded.ac, pEncoded.ac, qEncoded.ac, aEncoded.ac] : [lEncoded.ac, pEncoded.ac, qEncoded.ac]
  for (const ac of coefficients) {
    for (const value of ac) {
      hash[acStart + (acIndex >> 1)] |= Math.round(15 * value) << ((acIndex & 1) << 2)
      acIndex += 1
    }
  }
  return hash
}

function decodeChannel(hash: Uint8Array, header: HeaderInfo, acIndex: { value: number }, nx: number, ny: number, scale: number): number[] {
  const ac: number[] = []
  for (let cy = 0; cy < ny; cy += 1) {
    for (let cx = cy ? 0 : 1; cx * ny < nx * (ny - cy); cx += 1) {
      const index = acIndex.value
      acIndex.value += 1
      const nibble = (hash[header.acStart + (index >> 1)] >> ((index & 1) << 2)) & 15
      ac.push((nibble / 7.5 - 1) * scale)
    }
  }
  return ac
}

export function thumbHashToAverageRGBA(hash: Uint8Array): ThumbHashAverage {
  const header = inspectHeader(hash)
  const l = header.lDc
  const p = header.pDc
  const q = header.qDc
  const b = l - (2 / 3) * p
  const r = (3 * l - b + q) / 2
  const g = r - q
  return {
    r: Math.max(0, Math.min(1, r)),
    g: Math.max(0, Math.min(1, g)),
    b: Math.max(0, Math.min(1, b)),
    a: header.aDc,
  }
}

export function thumbHashToApproximateAspectRatio(hash: Uint8Array): number {
  inspectHeader(hash)
  const rawX = hash[3] & 7
  const hasAlpha = ((hash[2] ?? 0) & 0x80) !== 0
  const isLandscape = ((hash[4] ?? 0) & 0x80) !== 0
  const lx = isLandscape ? (hasAlpha ? 5 : 7) : rawX
  const ly = isLandscape ? rawX : hasAlpha ? 5 : 7
  return lx / ly
}

/** Decode a ThumbHash into the official 32px-long-edge placeholder RGBA image. */
export function thumbHashToRGBA(hash: Uint8Array): ThumbHashDecoded {
  const header = inspectHeader(hash)
  const { lx, ly, hasAlpha, lDc, pDc, qDc, lScale, pScale, qScale, aDc, aScale } = header
  const index = { value: 0 }
  const lAc = decodeChannel(hash, header, index, lx, ly, lScale)
  const pAc = decodeChannel(hash, header, index, 3, 3, pScale * 1.25)
  const qAc = decodeChannel(hash, header, index, 3, 3, qScale * 1.25)
  const aAc = hasAlpha ? decodeChannel(hash, header, index, 5, 5, aScale) : []
  const ratio = thumbHashToApproximateAspectRatio(hash)
  const w = Math.round(ratio > 1 ? THUMBHASH_PREVIEW_EDGE : THUMBHASH_PREVIEW_EDGE * ratio)
  const h = Math.round(ratio > 1 ? THUMBHASH_PREVIEW_EDGE / ratio : THUMBHASH_PREVIEW_EDGE)
  const rgba = new Uint8Array(w * h * 4)
  const fx = new Float64Array(Math.max(lx, hasAlpha ? 5 : 3))
  const fy = new Float64Array(Math.max(ly, hasAlpha ? 5 : 3))
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let l = lDc
      let p = pDc
      let q = qDc
      let a = aDc
      for (let cx = 0; cx < Math.max(lx, hasAlpha ? 5 : 3); cx += 1) fx[cx] = Math.cos((Math.PI / w) * (x + 0.5) * cx)
      for (let cy = 0; cy < Math.max(ly, hasAlpha ? 5 : 3); cy += 1) fy[cy] = Math.cos((Math.PI / h) * (y + 0.5) * cy)
      let lIndex = 0
      for (let cy = 0; cy < ly; cy += 1) {
        const fy2 = fy[cy] * 2
        for (let cx = cy ? 0 : 1; cx * ly < lx * (ly - cy); cx += 1) {
          l += lAc[lIndex] * fx[cx] * fy2
          lIndex += 1
        }
      }
      let pqIndex = 0
      for (let cy = 0; cy < 3; cy += 1) {
        const fy2 = fy[cy] * 2
        for (let cx = cy ? 0 : 1; cx < 3 - cy; cx += 1) {
          const factor = fx[cx] * fy2
          p += pAc[pqIndex] * factor
          q += qAc[pqIndex] * factor
          pqIndex += 1
        }
      }
      if (hasAlpha) {
        let aIndex = 0
        for (let cy = 0; cy < 5; cy += 1) {
          const fy2 = fy[cy] * 2
          for (let cx = cy ? 0 : 1; cx < 5 - cy; cx += 1) {
            a += aAc[aIndex] * fx[cx] * fy2
            aIndex += 1
          }
        }
      }
      const b = l - (2 / 3) * p
      const r = (3 * l - b + q) / 2
      const g = r - q
      const at = (y * w + x) * 4
      rgba[at] = Math.max(0, 255 * Math.min(1, r))
      rgba[at + 1] = Math.max(0, 255 * Math.min(1, g))
      rgba[at + 2] = Math.max(0, 255 * Math.min(1, b))
      rgba[at + 3] = Math.max(0, 255 * Math.min(1, a))
    }
  }
  return { w, h, rgba }
}

export function thumbHashToBase64(hash: Uint8Array): string {
  inspectHeader(hash)
  return bytesToBase64(hash)
}

export function thumbHashFromBase64(text: string): Uint8Array {
  const bytes = base64ToBytes(text)
  inspectHeader(bytes)
  return bytes
}

/** Resize to <=100 px, encode official-compatible ThumbHash, decode preview and produce report facts. */
export function processThumbHashRgba(
  data: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  options: ThumbHashOptions = {},
): ThumbHashResult {
  if (options.shouldCancel?.()) throw new E('THASH-9001', 'cancelled')
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new E('THASH-1002', 'invalid source dimensions')
  }
  if (width > MAX_THUMBHASH_SOURCE_EDGE || height > MAX_THUMBHASH_SOURCE_EDGE || width * height > MAX_THUMBHASH_SOURCE_PIXELS) {
    throw new E('THASH-1004', `image exceeds ${MAX_THUMBHASH_SOURCE_EDGE}px edge or ${MAX_THUMBHASH_SOURCE_PIXELS} pixels`)
  }
  const sample = resizeRgbaForThumbHash(data, width, height, options)
  if (options.shouldCancel?.()) throw new E('THASH-9001', 'cancelled')
  const operations = sample.sourcePixels * 4 + sample.width * sample.height * 128 + THUMBHASH_PREVIEW_EDGE * THUMBHASH_PREVIEW_EDGE * 16
  if (!Number.isFinite(operations) || operations > MAX_THUMBHASH_OPERATIONS) throw new E('THASH-1004', 'operation limit exceeded')
  const hash = rgbaToThumbHash(sample.width, sample.height, sample.data)
  if (options.shouldCancel?.()) throw new E('THASH-9001', 'cancelled')
  const preview = thumbHashToRGBA(hash)
  const average = thumbHashToAverageRGBA(hash)
  const aspect = thumbHashToApproximateAspectRatio(hash)
  return {
    hash,
    preview,
    report: {
      width,
      height,
      sampleWidth: sample.width,
      sampleHeight: sample.height,
      previewWidth: preview.w,
      previewHeight: preview.h,
      hashBytes: hash.length,
      hashBase64: bytesToBase64(hash),
      hashHex: bytesToHex(hash),
      hasAlpha: ((hash[2] ?? 0) & 0x80) !== 0,
      average,
      approximateAspectRatio: aspect,
      operations,
      semantics: THUMBHASH_SEMANTICS,
    },
  }
}
