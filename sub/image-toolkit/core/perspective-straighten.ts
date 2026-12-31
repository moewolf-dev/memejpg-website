import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export const MAX_STRAIGHTEN_EDGE = 4096
export const MAX_STRAIGHTEN_PIXELS = 4_000_000
export const MAX_STRAIGHTEN_OPERATIONS = 128_000_000
export const STRAIGHTEN_OPERATION_FACTOR = 24
export const STRAIGHTEN_DETECTION_MAX_EDGE = 256
export const STRAIGHTEN_MIN_AREA = 1e-4

export interface StraightenPoint {
  x: number
  y: number
}

export interface StraightenConfig {
  /** Normalized clockwise corners TL, TR, BR, BL in [0,1]; null means auto-detect. */
  corners: StraightenPoint[] | null
  /** 0 means derive from corner edge lengths. */
  outputWidth: number
  /** 0 means derive from corner edge lengths. */
  outputHeight: number
}

export const DEFAULT_STRAIGHTEN_CONFIG: StraightenConfig = {
  corners: null,
  outputWidth: 0,
  outputHeight: 0,
}

export const STRAIGHTEN_SEMANTICS =
  'corners normalized [0,1] clockwise TL,TR,BR,BL; strict convex non-self-intersecting quad with area>=1e-4; real inverse homography maps every output pixel center to the source quad; bilinear sampling at pixel centers with premultiplied alpha, alpha=0 output clears RGB; PNG output'

export interface StraightenOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface StraightenQuad extends StraightenPoint {
  /** Pixel coordinate in the source image's continuous edge space. */
  sourceX: number
  sourceY: number
}

export interface StraightenResult {
  data: Uint8ClampedArray
  width: number
  height: number
  sourceWidth: number
  sourceHeight: number
  config: StraightenConfig
  corners: StraightenPoint[]
  autoDetected: boolean
  areaRatio: number
  operations: number
  totalPixels: number
  homography: number[]
  semantics: string
}

export interface StraightenReport {
  sourceWidth: number
  sourceHeight: number
  width: number
  height: number
  corners: StraightenPoint[]
  autoDetected: boolean
  areaRatio: number
  operations: number
  homography: number[]
  outputWidth: number
  outputHeight: number
  semantics: string
}

export interface DocumentQuadDetection {
  corners: StraightenPoint[]
  threshold: number
  foregroundRatio: number
  areaRatio: number
  method: 'largest-component-convex-quad'
  sampleWidth: number
  sampleHeight: number
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function isPoint(value: unknown): value is StraightenPoint {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const point = value as Record<string, unknown>
  const x = point.x
  const y = point.y
  return typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y) && x >= 0 && x <= 1 && y >= 0 && y <= 1
}

function cloneCorners(corners: StraightenPoint[] | null): StraightenPoint[] | null {
  return corners ? corners.map((point) => ({ x: point.x, y: point.y })) : null
}

function cross(ax: number, ay: number, bx: number, by: number): number {
  return ax * by - ay * bx
}

function orientation(a: StraightenPoint, b: StraightenPoint, c: StraightenPoint): number {
  return cross(b.x - a.x, b.y - a.y, c.x - a.x, c.y - a.y)
}

function segmentsIntersect(a: StraightenPoint, b: StraightenPoint, c: StraightenPoint, d: StraightenPoint): boolean {
  const o1 = orientation(a, b, c)
  const o2 = orientation(a, b, d)
  const o3 = orientation(c, d, a)
  const o4 = orientation(c, d, b)
  const eps = 1e-12
  return ((o1 > eps && o2 < -eps) || (o1 < -eps && o2 > eps)) &&
    ((o3 > eps && o4 < -eps) || (o3 < -eps && o4 > eps))
}

export interface QuadValidation {
  area: number
  clockwise: boolean
  convex: boolean
  selfIntersecting: boolean
}

/** Structural/numeric metric used by both normalize/parse and tests. */
export function validateStraightenQuad(corners: unknown): QuadValidation {
  if (!Array.isArray(corners) || corners.length !== 4 || !corners.every(isPoint)) {
    throw new E('STRAIGHTEN-1001', 'corners must be four normalized {x,y} points in [0,1]')
  }
  const pts = corners as StraightenPoint[]
  let twiceArea = 0
  for (let i = 0; i < 4; i += 1) {
    const p = pts[i]
    const q = pts[(i + 1) % 4]
    twiceArea += p.x * q.y - q.x * p.y
  }
  const area = Math.abs(twiceArea) / 2
  const clockwise = twiceArea > 0
  let convex = true
  for (let i = 0; i < 4; i += 1) {
    const turn = orientation(pts[i], pts[(i + 1) % 4], pts[(i + 2) % 4])
    if (!(turn > 1e-12)) convex = false
  }
  const selfIntersecting =
    segmentsIntersect(pts[0], pts[1], pts[2], pts[3]) ||
    segmentsIntersect(pts[1], pts[2], pts[3], pts[0])
  if (!Number.isFinite(area) || area < STRAIGHTEN_MIN_AREA) {
    throw new E('STRAIGHTEN-1005', 'degenerate quad: area is too small')
  }
  if (selfIntersecting) throw new E('STRAIGHTEN-1005', 'self-intersecting quad')
  if (!clockwise) throw new E('STRAIGHTEN-1005', 'corners must be clockwise TL,TR,BR,BL')
  if (!convex) throw new E('STRAIGHTEN-1005', 'non-convex quad')
  return { area, clockwise, convex, selfIntersecting }
}

export function normalizeStraightenConfig(
  input: unknown,
  base: StraightenConfig = DEFAULT_STRAIGHTEN_CONFIG,
): { config: StraightenConfig; warnings: W[] } {
  const warnings: W[] = []
  const config: StraightenConfig = { ...base, corners: cloneCorners(base.corners) }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.corners !== undefined) {
    if (patch.corners === null) {
      config.corners = null
    } else {
      try {
        validateStraightenQuad(patch.corners)
        config.corners = cloneCorners(patch.corners as StraightenPoint[])
      } catch {
        warnings.push({ field: 'corners', reason: 'expected-clockwise-convex-quad-within-0-1' })
      }
    }
  }
  for (const key of ['outputWidth', 'outputHeight'] as const) {
    if (patch[key] === undefined) continue
    const value = toNumber(patch[key])
    if (!Number.isInteger(value) || value < 0 || value > MAX_STRAIGHTEN_EDGE) {
      warnings.push({ field: key, reason: `expected-integer-0-${MAX_STRAIGHTEN_EDGE}` })
    } else config[key] = value
  }
  return { config, warnings }
}

export function parseStraightenConfig(input: unknown): StraightenConfig {
  if (input == null) return { ...DEFAULT_STRAIGHTEN_CONFIG, corners: null }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('STRAIGHTEN-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: StraightenConfig = { ...DEFAULT_STRAIGHTEN_CONFIG, corners: null }
  if (patch.corners !== undefined) {
    if (patch.corners === null) config.corners = null
    else {
      validateStraightenQuad(patch.corners)
      config.corners = cloneCorners(patch.corners as StraightenPoint[])
    }
  }
  for (const key of ['outputWidth', 'outputHeight'] as const) {
    if (patch[key] === undefined) continue
    const value = toNumber(patch[key])
    if (!Number.isInteger(value) || value < 0 || value > MAX_STRAIGHTEN_EDGE) {
      throw new E('STRAIGHTEN-1001', `${key} must be an integer 0..${MAX_STRAIGHTEN_EDGE}`)
    }
    config[key] = value
  }
  return config
}

export function resolveStraightenQuad(corners: StraightenPoint[], width: number, height: number): StraightenQuad[] {
  return corners.map((point) => ({
    x: point.x,
    y: point.y,
    sourceX: point.x * width,
    sourceY: point.y * height,
  }))
}

export function defaultStraightenCorners(): StraightenPoint[] {
  return [
    { x: 0.05, y: 0.05 },
    { x: 0.95, y: 0.05 },
    { x: 0.95, y: 0.95 },
    { x: 0.05, y: 0.95 },
  ]
}

export function straightenAutoSize(corners: StraightenPoint[], width: number, height: number): { width: number; height: number } {
  const q = resolveStraightenQuad(corners, width, height)
  const dist = (a: StraightenQuad, b: StraightenQuad) => Math.hypot(a.sourceX - b.sourceX, a.sourceY - b.sourceY)
  const top = dist(q[0], q[1])
  const bottom = dist(q[3], q[2])
  const left = dist(q[0], q[3])
  const right = dist(q[1], q[2])
  return {
    width: Math.max(1, Math.round(Math.max(top, bottom))),
    height: Math.max(1, Math.round(Math.max(left, right))),
  }
}

/** Solve output(u,v) -> source(x,y) homography with h22 = 1 via 8x8 Gaussian elimination. */
export function solveStraightenHomography(
  outputWidth: number,
  outputHeight: number,
  sourceCorners: Array<{ x: number; y: number }>,
): number[] {
  const outPts = [
    [0, 0],
    [outputWidth, 0],
    [outputWidth, outputHeight],
    [0, outputHeight],
  ]
  const matrix: number[][] = []
  for (let i = 0; i < 4; i += 1) {
    const [u, v] = outPts[i]
    const { x, y } = sourceCorners[i]
    matrix.push([u, v, 1, 0, 0, 0, -x * u, -x * v, x])
    matrix.push([0, 0, 0, u, v, 1, -y * u, -y * v, y])
  }
  for (let col = 0; col < 8; col += 1) {
    let pivot = col
    for (let row = col + 1; row < 8; row += 1) {
      if (Math.abs(matrix[row][col]) > Math.abs(matrix[pivot][col])) pivot = row
    }
    if (Math.abs(matrix[pivot][col]) < 1e-12) throw new E('STRAIGHTEN-1005', 'singular perspective transform')
    if (pivot !== col) {
      const tmp = matrix[col]
      matrix[col] = matrix[pivot]
      matrix[pivot] = tmp
    }
    const div = matrix[col][col]
    for (let k = col; k <= 8; k += 1) matrix[col][k] /= div
    for (let row = 0; row < 8; row += 1) {
      if (row === col) continue
      const factor = matrix[row][col]
      if (factor === 0) continue
      for (let k = col; k <= 8; k += 1) matrix[row][k] -= factor * matrix[col][k]
    }
  }
  const h = matrix.map((row) => row[8])
  h.push(1)
  if (!h.every((value) => Number.isFinite(value))) throw new E('STRAIGHTEN-1005', 'singular perspective transform')
  return h
}

interface SampledImage {
  width: number
  height: number
  rgb: Float32Array
}

function sampleImage(data: Uint8ClampedArray | Uint8Array, width: number, height: number, maxEdge: number): SampledImage {
  const scale = Math.min(1, maxEdge / Math.max(width, height))
  const sw = Math.max(1, Math.min(maxEdge, Math.round(width * scale)))
  const sh = Math.max(1, Math.min(maxEdge, Math.round(height * scale)))
  const rgb = new Float32Array(sw * sh * 3)
  for (let sy = 0; sy < sh; sy += 1) {
    const y0 = Math.floor((sy * height) / sh)
    const y1 = Math.max(y0 + 1, Math.floor(((sy + 1) * height) / sh))
    for (let sx = 0; sx < sw; sx += 1) {
      const x0 = Math.floor((sx * width) / sw)
      const x1 = Math.max(x0 + 1, Math.floor(((sx + 1) * width) / sw))
      let sr = 0
      let sg = 0
      let sb = 0
      let count = 0
      for (let y = y0; y < Math.min(height, y1); y += 1) {
        for (let x = x0; x < Math.min(width, x1); x += 1) {
          const at = (y * width + x) * 4
          const alpha = data[at + 3]
          const inv = 255 - alpha
          sr += (data[at] * alpha + 255 * inv) / 255
          sg += (data[at + 1] * alpha + 255 * inv) / 255
          sb += (data[at + 2] * alpha + 255 * inv) / 255
          count += 1
        }
      }
      const out = (sy * sw + sx) * 3
      rgb[out] = count > 0 ? sr / count : 255
      rgb[out + 1] = count > 0 ? sg / count : 255
      rgb[out + 2] = count > 0 ? sb / count : 255
    }
  }
  return { width: sw, height: sh, rgb }
}

function convexHull(points: Array<{ x: number; y: number }>): Array<{ x: number; y: number }> {
  const sorted = points.slice().sort((a, b) => (a.x - b.x) || (a.y - b.y))
  if (sorted.length <= 1) return sorted
  const lower: Array<{ x: number; y: number }> = []
  for (const point of sorted) {
    while (lower.length >= 2 && orientation(lower[lower.length - 2], lower[lower.length - 1], point) <= 0) lower.pop()
    lower.push(point)
  }
  const upper: Array<{ x: number; y: number }> = []
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const point = sorted[i]
    while (upper.length >= 2 && orientation(upper[upper.length - 2], upper[upper.length - 1], point) <= 0) upper.pop()
    upper.push(point)
  }
  lower.pop()
  upper.pop()
  return lower.concat(upper)
}

function simplifyToQuad(hull: Array<{ x: number; y: number }>): Array<{ x: number; y: number }> {
  const points = hull.slice()
  while (points.length > 4) {
    let remove = 0
    let smallest = Infinity
    for (let i = 0; i < points.length; i += 1) {
      const prev = points[(i - 1 + points.length) % points.length]
      const cur = points[i]
      const next = points[(i + 1) % points.length]
      const area = Math.abs(cross(cur.x - prev.x, cur.y - prev.y, next.x - cur.x, next.y - cur.y))
      if (area < smallest - 1e-12) {
        smallest = area
        remove = i
      }
    }
    points.splice(remove, 1)
  }
  return points
}

function orderClockwiseFromTopLeft(points: Array<{ x: number; y: number }>): StraightenPoint[] {
  const cx = points.reduce((sum, p) => sum + p.x, 0) / points.length
  const cy = points.reduce((sum, p) => sum + p.y, 0) / points.length
  const sorted = points.slice().sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx))
  let start = 0
  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i].x + sorted[i].y < sorted[start].x + sorted[start].y) start = i
  }
  return sorted.slice(start).concat(sorted.slice(0, start)).map((p) => ({ x: p.x, y: p.y }))
}

/**
 * Independent deterministic document-border detector: flatten over white,
 * downsample to <=256px, estimate border background, Otsu-threshold the max
 * channel difference, take the largest 4-connected component, compute its
 * convex hull and collapse it to four corners. Returns null when no plausible
 * quad exists so the UI/API can fall back to manual corners.
 */
export function detectDocumentQuadPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
): DocumentQuadDetection | null {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 8 || height < 8) return null
  if (width > MAX_STRAIGHTEN_EDGE || height > MAX_STRAIGHTEN_EDGE || width * height > MAX_STRAIGHTEN_PIXELS) return null
  if (data.length < width * height * 4) return null
  const sample = sampleImage(data, width, height, STRAIGHTEN_DETECTION_MAX_EDGE)
  const { width: sw, height: sh, rgb } = sample
  if (sw < 8 || sh < 8) return null
  let br = 0
  let bg = 0
  let bb = 0
  let border = 0
  for (let y = 0; y < sh; y += 1) {
    for (let x = 0; x < sw; x += 1) {
      if (x !== 0 && y !== 0 && x !== sw - 1 && y !== sh - 1) continue
      const at = (y * sw + x) * 3
      br += rgb[at]
      bg += rgb[at + 1]
      bb += rgb[at + 2]
      border += 1
    }
  }
  br /= border
  bg /= border
  bb /= border
  const diff = new Uint8Array(sw * sh)
  const histogram = new Uint32Array(256)
  let minDiff = 255
  let maxDiff = 0
  for (let y = 0; y < sh; y += 1) {
    for (let x = 0; x < sw; x += 1) {
      const at = (y * sw + x) * 3
      const value = Math.max(
        Math.abs(rgb[at] - br),
        Math.abs(rgb[at + 1] - bg),
        Math.abs(rgb[at + 2] - bb),
      )
      const q = Math.max(0, Math.min(255, Math.round(value)))
      diff[y * sw + x] = q
      histogram[q] += 1
      if (q < minDiff) minDiff = q
      if (q > maxDiff) maxDiff = q
    }
  }
  if (maxDiff - minDiff < 24) return null
  const total = sw * sh
  let sum = 0
  for (let i = 0; i < 256; i += 1) sum += i * histogram[i]
  let sumB = 0
  let wB = 0
  let bestT = minDiff
  let bestVar = -1
  for (let t = 0; t < 256; t += 1) {
    wB += histogram[t]
    if (wB === 0) continue
    const wF = total - wB
    if (wF === 0) break
    sumB += t * histogram[t]
    const mB = sumB / wB
    const mF = (sum - sumB) / wF
    const between = wB * wF * (mB - mF) * (mB - mF)
    if (between > bestVar) {
      bestVar = between
      bestT = t + 0.5
    }
  }
  const threshold = Math.max(24, Math.min(254, Math.round(bestT)))
  if (maxDiff <= threshold) return null
  const mask = new Uint8Array(sw * sh)
  let foregroundCount = 0
  for (let i = 0; i < sw * sh; i += 1) {
    if (diff[i] > threshold) {
      mask[i] = 1
      foregroundCount += 1
    }
  }
  const foregroundRatio = foregroundCount / (sw * sh)
  if (foregroundRatio < 0.01 || foregroundRatio > 0.995) return null
  const visited = new Uint8Array(sw * sh)
  const queue = new Int32Array(sw * sh)
  let bestComponent: number[] = []
  for (let start = 0; start < sw * sh; start += 1) {
    if (!mask[start] || visited[start]) continue
    let head = 0
    let tail = 0
    queue[tail++] = start
    visited[start] = 1
    const component: number[] = []
    while (head < tail) {
      const idx = queue[head++]
      component.push(idx)
      const x = idx % sw
      const y = (idx - x) / sw
      const neighbours = [
        x > 0 ? idx - 1 : -1,
        x + 1 < sw ? idx + 1 : -1,
        y > 0 ? idx - sw : -1,
        y + 1 < sh ? idx + sw : -1,
      ]
      for (const next of neighbours) {
        if (next < 0 || visited[next] || !mask[next]) continue
        visited[next] = 1
        queue[tail++] = next
      }
    }
    if (component.length > bestComponent.length) bestComponent = component
  }
  if (bestComponent.length < Math.max(16, Math.ceil(sw * sh * 0.01))) return null
  const points = bestComponent.map((idx) => ({ x: idx % sw, y: Math.floor(idx / sw) }))
  const hull = convexHull(points)
  if (hull.length < 4) return null
  const quadPixels = simplifyToQuad(hull)
  if (quadPixels.length !== 4) return null
  const normalized = quadPixels.map((p) => ({ x: (p.x + 0.5) / sw, y: (p.y + 0.5) / sh }))
  const corners = orderClockwiseFromTopLeft(normalized)
  try {
    const validation = validateStraightenQuad(corners)
    return {
      corners,
      threshold,
      foregroundRatio,
      areaRatio: validation.area,
      method: 'largest-component-convex-quad',
      sampleWidth: sw,
      sampleHeight: sh,
    }
  } catch {
    return null
  }
}

function clampRange(value: number, max: number): number {
  return value < 0 ? 0 : value > max ? max : value
}

export async function straightenPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: unknown = DEFAULT_STRAIGHTEN_CONFIG,
  options: StraightenOptions = {},
): Promise<StraightenResult> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 2 || height < 2) throw new E('STRAIGHTEN-1001', 'invalid')
  const sourcePixels = width * height
  if (width > MAX_STRAIGHTEN_EDGE || height > MAX_STRAIGHTEN_EDGE || sourcePixels > MAX_STRAIGHTEN_PIXELS) {
    throw new E('STRAIGHTEN-1004', 'source limit exceeded')
  }
  if (data.length < sourcePixels * 4) throw new E('STRAIGHTEN-1001', 'invalid pixel buffer')
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('STRAIGHTEN-9001', 'cancelled')
  }
  const yieldPoint = async () => {
    check()
    await yieldEvery()
    check()
  }
  await yieldPoint()

  const config = parseStraightenConfig(rawConfig)
  let corners = config.corners
  let autoDetected = false
  if (!corners) {
    const detection = detectDocumentQuadPixels(data, width, height)
    if (!detection) throw new E('STRAIGHTEN-1005', 'cannot detect document border; configure four corners manually')
    corners = detection.corners
    autoDetected = true
  }
  const validation = validateStraightenQuad(corners)
  const quad = resolveStraightenQuad(corners, width, height)
  const auto = straightenAutoSize(corners, width, height)
  const outputWidth = config.outputWidth > 0 ? config.outputWidth : auto.width
  const outputHeight = config.outputHeight > 0 ? config.outputHeight : auto.height
  if (
    outputWidth < 1 || outputHeight < 1 || outputWidth > MAX_STRAIGHTEN_EDGE || outputHeight > MAX_STRAIGHTEN_EDGE ||
    outputWidth * outputHeight > MAX_STRAIGHTEN_PIXELS
  ) {
    throw new E('STRAIGHTEN-1004', 'output limit exceeded')
  }
  const totalPixels = outputWidth * outputHeight
  const operations = totalPixels * STRAIGHTEN_OPERATION_FACTOR + sourcePixels
  if (!Number.isFinite(operations) || operations > MAX_STRAIGHTEN_OPERATIONS) throw new E('STRAIGHTEN-1004', 'operation limit exceeded')
  const homography = solveStraightenHomography(outputWidth, outputHeight, quad.map((p) => ({ x: p.sourceX, y: p.sourceY })))
  const out = new Uint8ClampedArray(totalPixels * 4)
  check()
  for (let y = 0; y < outputHeight; y += 1) {
    if (y > 0 && y % 32 === 0) await yieldPoint()
    const v = y + 0.5
    for (let x = 0; x < outputWidth; x += 1) {
      const u = x + 0.5
      const den = homography[6] * u + homography[7] * v + homography[8]
      if (!Number.isFinite(den) || Math.abs(den) < 1e-12) continue
      const sx = clampRange((homography[0] * u + homography[1] * v + homography[2]) / den, width)
      const sy = clampRange((homography[3] * u + homography[4] * v + homography[5]) / den, height)
      const fx = sx - 0.5
      const fy = sy - 0.5
      const x0 = Math.floor(fx)
      const y0 = Math.floor(fy)
      const wx = fx - x0
      const wy = fy - y0
      const ix0 = Math.max(0, Math.min(width - 1, x0))
      const ix1 = Math.max(0, Math.min(width - 1, x0 + 1))
      const iy0 = Math.max(0, Math.min(height - 1, y0))
      const iy1 = Math.max(0, Math.min(height - 1, y0 + 1))
      const samples = [
        [ix0, iy0, (1 - wx) * (1 - wy)],
        [ix1, iy0, wx * (1 - wy)],
        [ix0, iy1, (1 - wx) * wy],
        [ix1, iy1, wx * wy],
      ] as const
      let alphaAmount = 0
      let pr = 0
      let pg = 0
      let pb = 0
      for (const [ix, iy, weight] of samples) {
        if (weight === 0) continue
        const at = (iy * width + ix) * 4
        const alpha = data[at + 3]
        if (alpha === 0) continue
        const wa = weight * alpha
        alphaAmount += wa
        pr += data[at] * wa
        pg += data[at + 1] * wa
        pb += data[at + 2] * wa
      }
      const outAlpha = Math.max(0, Math.min(255, Math.round(alphaAmount)))
      if (outAlpha === 0 || alphaAmount <= 0) continue
      const at = (y * outputWidth + x) * 4
      out[at] = Math.max(0, Math.min(255, Math.round(pr / alphaAmount)))
      out[at + 1] = Math.max(0, Math.min(255, Math.round(pg / alphaAmount)))
      out[at + 2] = Math.max(0, Math.min(255, Math.round(pb / alphaAmount)))
      out[at + 3] = outAlpha
    }
  }
  check()
  return {
    data: out,
    width: outputWidth,
    height: outputHeight,
    sourceWidth: width,
    sourceHeight: height,
    config: { ...config, corners: cloneCorners(corners) },
    corners: cloneCorners(corners) ?? [],
    autoDetected,
    areaRatio: validation.area,
    operations,
    totalPixels,
    homography,
    semantics: STRAIGHTEN_SEMANTICS,
  }
}
