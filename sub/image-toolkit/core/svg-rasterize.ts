import { ToolkitError } from './errors'
import type { ConfigWarning } from './exif'
import { encodeRgbaPng } from './png-encode'
import {
  MAX_SVG_RASTER_EDGE,
  MAX_SVG_RASTER_OPERATIONS,
  MAX_SVG_RASTER_PIXELS,
  formatSvgNumber,
  parseSvgColor,
  parseStaticSvg,
  rgbaToHex,
  serializeStaticSvg,
  type Rgba,
  type SvgDocument,
  type SvgNode,
  type SvgShape,
} from './svg-static'

export { MAX_SVG_RASTER_EDGE, MAX_SVG_RASTER_PIXELS } from './svg-static'

export const MIN_SVG_RASTER_WIDTH = 1
export const MAX_SVG_RASTER_WIDTH = MAX_SVG_RASTER_EDGE
export const MIN_SVG_RASTER_SCALE = 0.1
export const MAX_SVG_RASTER_SCALE = 8
export const RASTER_SUPERSAMPLE = 4
export const MAX_SVG_RASTER_INPUT_BYTES = 2 * 1024 * 1024
export const MAX_SVG_RASTER_OUTPUT_BYTES = 20 * 1024 * 1024
export const SVG_RASTERIZE_SEMANTICS =
  'independent strict static SVG subset rasterizer (svg/g/path/rect/circle/ellipse/line/polyline/polygon; no scripts/events/external links/CSS/images/animation/DTD/entities/unknown namespaces): parses and rebuilds geometry without inserting SVG into the DOM or decoding it as an image, maps the viewBox uniformly to output width=round(config.width*config.scale) preserving aspect ratio, supports fill (nonzero/evenodd), stroke, fill/stroke/group opacity and transparent or solid background, supersamples coverage 4x4 then composites straight-alpha source-over, and encodes a real RGBA PNG with no metadata; limits 2 MiB input / 4096 px edge / 8,000,000 output pixels / 200,000,000 sample operations / 5000 nodes / 100,000 path commands; unsupported elements, transforms, gradients, filters, clips, masks, text, advanced CSS colors and external resources are rejected rather than approximated'

export interface SvgRasterizeConfig {
  width: number
  scale: number
  background: string
}

export const DEFAULT_SVG_RASTERIZE_CONFIG: SvgRasterizeConfig = {
  width: 512,
  scale: 1,
  background: 'transparent',
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function normalizeBackground(raw: string): string | null {
  const value = raw.trim()
  if (value.toLowerCase() === 'transparent') return 'transparent'
  if (!/^#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?$/.test(value)) return null
  const color = parseSvgColor(value)
  return color ? rgbaToHex(color) : null
}

export function normalizeSvgRasterizeConfig(
  input: unknown,
  base: SvgRasterizeConfig = DEFAULT_SVG_RASTERIZE_CONFIG,
): { config: SvgRasterizeConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.width !== undefined) {
    const value = toNumber(patch.width)
    if (Number.isInteger(value) && value >= MIN_SVG_RASTER_WIDTH && value <= MAX_SVG_RASTER_WIDTH) config.width = value
    else warnings.push({ field: 'width', reason: `expected-integer-${MIN_SVG_RASTER_WIDTH}-${MAX_SVG_RASTER_WIDTH}` })
  }
  if (patch.scale !== undefined) {
    const value = toNumber(patch.scale)
    if (Number.isFinite(value) && value >= MIN_SVG_RASTER_SCALE && value <= MAX_SVG_RASTER_SCALE) config.scale = value
    else warnings.push({ field: 'scale', reason: `expected-number-${MIN_SVG_RASTER_SCALE}-${MAX_SVG_RASTER_SCALE}` })
  }
  if (patch.background !== undefined) {
    if (typeof patch.background === 'string') {
      const normalized = normalizeBackground(patch.background)
      if (normalized) config.background = normalized
      else warnings.push({ field: 'background', reason: 'expected-transparent-or-hex' })
    } else {
      warnings.push({ field: 'background', reason: 'expected-transparent-or-hex' })
    }
  }
  return { config, warnings }
}

export function parseSvgRasterizeConfig(input: unknown): SvgRasterizeConfig {
  if (input == null) return { ...DEFAULT_SVG_RASTERIZE_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new ToolkitError('SVGRASTER-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: SvgRasterizeConfig = { ...DEFAULT_SVG_RASTERIZE_CONFIG }
  if (patch.width !== undefined) {
    const value = toNumber(patch.width)
    if (!Number.isInteger(value) || value < MIN_SVG_RASTER_WIDTH || value > MAX_SVG_RASTER_WIDTH) {
      throw new ToolkitError('SVGRASTER-1001', `width must be an integer ${MIN_SVG_RASTER_WIDTH}..${MAX_SVG_RASTER_WIDTH}`)
    }
    config.width = value
  }
  if (patch.scale !== undefined) {
    const value = toNumber(patch.scale)
    if (!Number.isFinite(value) || value < MIN_SVG_RASTER_SCALE || value > MAX_SVG_RASTER_SCALE) {
      throw new ToolkitError('SVGRASTER-1001', `scale must be a number ${MIN_SVG_RASTER_SCALE}..${MAX_SVG_RASTER_SCALE}`)
    }
    config.scale = value
  }
  if (patch.background !== undefined) {
    if (typeof patch.background !== 'string') throw new ToolkitError('SVGRASTER-1001', 'background must be transparent or #rrggbb')
    const normalized = normalizeBackground(patch.background)
    if (!normalized) throw new ToolkitError('SVGRASTER-1001', 'background must be transparent or #rrggbb')
    config.background = normalized
  }
  return config
}

export interface SvgRasterizeReport {
  width: number
  height: number
  viewBoxWidth: number
  viewBoxHeight: number
  scale: number
  background: string
  shapes: number
  nodes: number
  paths: number
  transparentPixels: number
  partialPixels: number
  opaquePixels: number
  operations: number
  outputBytes: number
  semantics: string
}

interface Point {
  x: number
  y: number
}

interface Subpath {
  points: Point[]
  closed: boolean
}

interface DeviceMap {
  scale: number
  offsetX: number
  offsetY: number
  width: number
  height: number
}

function mapPoint(map: DeviceMap, x: number, y: number): Point {
  return { x: x * map.scale + map.offsetX, y: y * map.scale + map.offsetY }
}

function flattenCubic(out: Point[], x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, tolerance: number, depth = 0): void {
  if (depth >= 12) {
    out.push({ x: x3, y: y3 })
    return
  }
  const dx = x3 - x0
  const dy = y3 - y0
  const length = Math.hypot(dx, dy)
  let flat = false
  if (length < 1e-9) {
    flat = Math.hypot(x1 - x0, y1 - y0) <= tolerance && Math.hypot(x2 - x0, y2 - y0) <= tolerance
  } else {
    const d1 = Math.abs((x1 - x0) * dy - (y1 - y0) * dx) / length
    const d2 = Math.abs((x2 - x0) * dy - (y2 - y0) * dx) / length
    flat = d1 <= tolerance && d2 <= tolerance
  }
  if (flat) {
    out.push({ x: x3, y: y3 })
    return
  }
  const x01 = (x0 + x1) / 2
  const y01 = (y0 + y1) / 2
  const x12 = (x1 + x2) / 2
  const y12 = (y1 + y2) / 2
  const x23 = (x2 + x3) / 2
  const y23 = (y2 + y3) / 2
  const x012 = (x01 + x12) / 2
  const y012 = (y01 + y12) / 2
  const x123 = (x12 + x23) / 2
  const y123 = (y12 + y23) / 2
  const x0123 = (x012 + x123) / 2
  const y0123 = (y012 + y123) / 2
  flattenCubic(out, x0, y0, x01, y01, x012, y012, x0123, y0123, tolerance, depth + 1)
  flattenCubic(out, x0123, y0123, x123, y123, x23, y23, x3, y3, tolerance, depth + 1)
}

function flattenQuadratic(out: Point[], x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, tolerance: number, depth = 0): void {
  if (depth >= 12) {
    out.push({ x: x2, y: y2 })
    return
  }
  const dx = x2 - x0
  const dy = y2 - y0
  const length = Math.hypot(dx, dy)
  const deviation = length < 1e-9 ? Math.hypot(x1 - x0, y1 - y0) : Math.abs((x1 - x0) * dy - (y1 - y0) * dx) / length
  if (deviation <= tolerance) {
    out.push({ x: x2, y: y2 })
    return
  }
  const x01 = (x0 + x1) / 2
  const y01 = (y0 + y1) / 2
  const x12 = (x1 + x2) / 2
  const y12 = (y1 + y2) / 2
  const x012 = (x01 + x12) / 2
  const y012 = (y01 + y12) / 2
  flattenQuadratic(out, x0, y0, x01, y01, x012, y012, tolerance, depth + 1)
  flattenQuadratic(out, x012, y012, x12, y12, x2, y2, tolerance, depth + 1)
}

function appendArc(out: Point[], x0: number, y0: number, rxRaw: number, ryRaw: number, rotationDeg: number, largeArc: boolean, sweep: boolean, x: number, y: number, tolerance: number): void {
  if (x0 === x && y0 === y) return
  let rx = Math.abs(rxRaw)
  let ry = Math.abs(ryRaw)
  if (rx === 0 || ry === 0) {
    out.push({ x, y })
    return
  }
  const phi = (rotationDeg * Math.PI) / 180
  const cosPhi = Math.cos(phi)
  const sinPhi = Math.sin(phi)
  const dx = (x0 - x) / 2
  const dy = (y0 - y) / 2
  const x1p = cosPhi * dx + sinPhi * dy
  const y1p = -sinPhi * dx + cosPhi * dy
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry)
  if (lambda > 1) {
    const factor = Math.sqrt(lambda)
    rx *= factor
    ry *= factor
  }
  const rx2 = rx * rx
  const ry2 = ry * ry
  const numerator = rx2 * ry2 - rx2 * y1p * y1p - ry2 * x1p * x1p
  const denominator = rx2 * y1p * y1p + ry2 * x1p * x1p
  const coefficient = (largeArc === sweep ? -1 : 1) * Math.sqrt(Math.max(0, numerator / (denominator || 1)))
  const cxp = (coefficient * (rx * y1p)) / ry
  const cyp = (coefficient * -(ry * x1p)) / rx
  const cx = cosPhi * cxp - sinPhi * cyp + (x0 + x) / 2
  const cy = sinPhi * cxp + cosPhi * cyp + (y0 + y) / 2
  const angle = (ux: number, uy: number, vx: number, vy: number): number => {
    const dot = ux * vx + uy * vy
    const len = Math.hypot(ux, uy) * Math.hypot(vx, vy)
    const ratio = Math.max(-1, Math.min(1, len === 0 ? 1 : dot / len))
    const base = Math.acos(ratio)
    return ux * vy - uy * vx < 0 ? -base : base
  }
  const ux = (x1p - cxp) / rx
  const uy = (y1p - cyp) / ry
  const vx = (-x1p - cxp) / rx
  const vy = (-y1p - cyp) / ry
  const theta1 = angle(1, 0, ux, uy)
  let delta = angle(ux, uy, vx, vy)
  if (!sweep && delta > 0) delta -= 2 * Math.PI
  if (sweep && delta < 0) delta += 2 * Math.PI
  const segments = Math.max(1, Math.ceil(Math.abs(delta) / (Math.PI / 2)))
  const step = delta / segments
  const kappa = (4 / 3) * Math.tan(step / 4)
  for (let index = 0; index < segments; index += 1) {
    const start = theta1 + index * step
    const end = start + step
    const cosStart = Math.cos(start)
    const sinStart = Math.sin(start)
    const cosEnd = Math.cos(end)
    const sinEnd = Math.sin(end)
    const map = (px: number, py: number): Point => ({
      x: cx + cosPhi * rx * px - sinPhi * ry * py,
      y: cy + sinPhi * rx * px + cosPhi * ry * py,
    })
    const p0 = map(cosStart, sinStart)
    const p3 = map(cosEnd, sinEnd)
    const cp1 = map(cosStart - kappa * sinStart, sinStart + kappa * cosStart)
    const cp2 = map(cosEnd + kappa * sinEnd, sinEnd - kappa * cosEnd)
    flattenCubic(out, p0.x, p0.y, cp1.x, cp1.y, cp2.x, cp2.y, p3.x, p3.y, tolerance)
  }
}

function arcSubpathsFix(shape: Extract<SvgShape, { type: 'path' }>, map: DeviceMap): Subpath[] {
  // Re-run path flattening with arcs mapped to device space first.
  const subpaths: Subpath[] = []
  let current: Subpath | null = null
  let currentX = 0
  let currentY = 0
  let startX = 0
  let startY = 0
  const tolerance = 0.2
  const finish = () => {
    if (current && current.points.length > 0) subpaths.push(current)
    current = null
  }
  const ensure = (): Subpath => {
    if (!current) current = { points: [mapPoint(map, currentX, currentY)], closed: false }
    return current
  }
  for (const command of shape.commands) {
    switch (command.cmd) {
      case 'M':
        finish()
        currentX = command.x
        currentY = command.y
        startX = command.x
        startY = command.y
        current = { points: [mapPoint(map, currentX, currentY)], closed: false }
        break
      case 'L':
        currentX = command.x
        currentY = command.y
        ensure().points.push(mapPoint(map, currentX, currentY))
        break
      case 'C': {
        const sub = ensure()
        const p0 = mapPoint(map, currentX, currentY)
        const p1 = mapPoint(map, command.x1, command.y1)
        const p2 = mapPoint(map, command.x2, command.y2)
        const p3 = mapPoint(map, command.x, command.y)
        flattenCubic(sub.points, p0.x, p0.y, p1.x, p1.y, p2.x, p2.y, p3.x, p3.y, tolerance)
        currentX = command.x
        currentY = command.y
        break
      }
      case 'Q': {
        const sub = ensure()
        const p0 = mapPoint(map, currentX, currentY)
        const p1 = mapPoint(map, command.x1, command.y1)
        const p2 = mapPoint(map, command.x, command.y)
        flattenQuadratic(sub.points, p0.x, p0.y, p1.x, p1.y, p2.x, p2.y, tolerance)
        currentX = command.x
        currentY = command.y
        break
      }
      case 'A': {
        const sub = ensure()
        const p0 = mapPoint(map, currentX, currentY)
        const p1 = mapPoint(map, command.x, command.y)
        appendArc(
          sub.points,
          p0.x,
          p0.y,
          Math.abs(command.rx) * map.scale,
          Math.abs(command.ry) * map.scale,
          command.rotation,
          command.largeArc,
          command.sweep,
          p1.x,
          p1.y,
          tolerance,
        )
        currentX = command.x
        currentY = command.y
        break
      }
      case 'Z':
        if (current) current.closed = true
        currentX = startX
        currentY = startY
        finish()
        break
    }
  }
  finish()
  return subpaths
}

function shapeSubpaths(shape: SvgShape, map: DeviceMap): Subpath[] {
  switch (shape.type) {
    case 'path':
      return arcSubpathsFix(shape, map)
    case 'rect': {
      if (shape.width <= 0 || shape.height <= 0) return []
      const p0 = mapPoint(map, shape.x, shape.y)
      const p1 = mapPoint(map, shape.x + shape.width, shape.y)
      const p2 = mapPoint(map, shape.x + shape.width, shape.y + shape.height)
      const p3 = mapPoint(map, shape.x, shape.y + shape.height)
      return [{ points: [p0, p1, p2, p3], closed: true }]
    }
    case 'circle':
    case 'ellipse': {
      const cx = shape.type === 'circle' ? shape.cx : shape.cx
      const cy = shape.type === 'circle' ? shape.cy : shape.cy
      const rx = shape.type === 'circle' ? shape.r : shape.rx
      const ry = shape.type === 'circle' ? shape.r : shape.ry
      if (rx <= 0 || ry <= 0) return []
      const radiusPx = Math.max(rx, ry) * map.scale
      const segments = Math.max(24, Math.min(512, Math.ceil(radiusPx * 2)))
      const points: Point[] = []
      for (let index = 0; index < segments; index += 1) {
        const angle = (index / segments) * Math.PI * 2
        points.push(mapPoint(map, cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry))
      }
      return [{ points, closed: true }]
    }
    case 'line':
      return [{ points: [mapPoint(map, shape.x1, shape.y1), mapPoint(map, shape.x2, shape.y2)], closed: false }]
    case 'polyline':
      return [{ points: shape.points.map((point) => mapPoint(map, point.x, point.y)), closed: false }]
    case 'polygon':
      return [{ points: shape.points.map((point) => mapPoint(map, point.x, point.y)), closed: true }]
  }
}

function pointInFill(px: number, py: number, subpaths: Subpath[], rule: 'nonzero' | 'evenodd'): boolean {
  let winding = 0
  let crossings = 0
  for (const subpath of subpaths) {
    const points = subpath.points
    if (points.length < 3) continue
    for (let index = 0; index < points.length; index += 1) {
      const a = points[index]
      const b = points[(index + 1) % points.length]
      if (a.y <= py) {
        if (b.y > py && (b.x - a.x) * (py - a.y) - (px - a.x) * (b.y - a.y) > 0) {
          winding += 1
          crossings += 1
        }
      } else if (b.y <= py && (b.x - a.x) * (py - a.y) - (px - a.x) * (b.y - a.y) < 0) {
        winding -= 1
        crossings += 1
      }
    }
  }
  return rule === 'evenodd' ? (crossings & 1) === 1 : winding !== 0
}

function strokeEdges(subpaths: Subpath[], closeOpen: boolean): Array<[Point, Point]> {
  const edges: Array<[Point, Point]> = []
  for (const subpath of subpaths) {
    const points = subpath.points
    if (points.length < 2) continue
    for (let index = 0; index + 1 < points.length; index += 1) edges.push([points[index], points[index + 1]])
    if ((subpath.closed || closeOpen) && points.length > 2) edges.push([points[points.length - 1], points[0]])
  }
  return edges
}

function pointInPolygon(px: number, py: number, points: Point[]): boolean {
  if (points.length < 3) return false
  let inside = false
  for (let index = 0, previous = points.length - 1; index < points.length; previous = index, index += 1) {
    const a = points[index]
    const b = points[previous]
    if ((a.y > py) !== (b.y > py) && px < ((b.x - a.x) * (py - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

function buildJoinPolygons(subpaths: Subpath[], halfWidth: number, linejoin: 'miter' | 'round' | 'bevel'): Point[][] {
  if (linejoin === 'round') return []
  const polygons: Point[][] = []
  for (const subpath of subpaths) {
    const points = subpath.points
    if (points.length < 3) continue
    const count = points.length
    const vertexCount = subpath.closed ? count : count - 2
    for (let index = 0; index < vertexCount; index += 1) {
      const vIndex = subpath.closed ? index : index + 1
      const v = points[vIndex]
      const prev = points[(vIndex - 1 + count) % count]
      const next = points[(vIndex + 1) % count]
      const ax = v.x - prev.x
      const ay = v.y - prev.y
      const bx = next.x - v.x
      const by = next.y - v.y
      const lenA = Math.hypot(ax, ay)
      const lenB = Math.hypot(bx, by)
      if (lenA < 1e-9 || lenB < 1e-9) continue
      const d1x = ax / lenA
      const d1y = ay / lenA
      const d2x = bx / lenB
      const d2y = by / lenB
      const cross = d1x * d2y - d1y * d2x
      const dot = d1x * d2x + d1y * d2y
      if (Math.abs(cross) < 1e-4 || dot > 0.999) continue
      const n1x = cross > 0 ? d1y : -d1y
      const n1y = cross > 0 ? -d1x : d1x
      const n2x = cross > 0 ? d2y : -d2y
      const n2y = cross > 0 ? -d2x : d2x
      const A = { x: v.x + n1x * halfWidth, y: v.y + n1y * halfWidth }
      const B = { x: v.x + n2x * halfWidth, y: v.y + n2y * halfWidth }
      if (linejoin === 'bevel') {
        polygons.push([v, A, B])
        continue
      }
      const denom = cross
      const t = ((B.x - A.x) * d2y - (B.y - A.y) * d2x) / denom
      const M = { x: A.x + d1x * t, y: A.y + d1y * t }
      const miterLength = Math.hypot(M.x - v.x, M.y - v.y)
      if (miterLength <= 4 * halfWidth + 1e-6) polygons.push([v, A, M, B])
      else polygons.push([v, A, B])
    }
  }
  return polygons
}

function pointInStroke(
  px: number,
  py: number,
  subpaths: Subpath[],
  halfWidth: number,
  cap: 'butt' | 'round' | 'square',
  joinPolygons: Point[][],
): boolean {
  if (halfWidth <= 0) return false
  for (const polygon of joinPolygons) {
    if (pointInPolygon(px, py, polygon)) return true
  }
  const r2 = halfWidth * halfWidth
  for (const subpath of subpaths) {
    const points = subpath.points
    if (points.length < 2) continue
    const closed = subpath.closed
    const edgeCount = closed && points.length > 2 ? points.length : points.length - 1
    const vertexHit = (point: Point): boolean => {
      const dx = px - point.x
      const dy = py - point.y
      return dx * dx + dy * dy <= r2
    }
    for (let index = 0; index < edgeCount; index += 1) {
      const a = points[index]
      const b = points[(index + 1) % points.length]
      const dx = b.x - a.x
      const dy = b.y - a.y
      const length2 = dx * dx + dy * dy
      const t = length2 === 0 ? 0 : ((px - a.x) * dx + (py - a.y) * dy) / length2
      if (t >= 0 && t <= 1) {
        if (length2 === 0) continue
        const cx = a.x + t * dx
        const cy = a.y + t * dy
        const ddx = px - cx
        const ddy = py - cy
        if (ddx * ddx + ddy * ddy <= r2) return true
        continue
      }
      const isStart = t < 0
      const endpoint = isStart ? a : b
      if (closed) {
        if (vertexHit(endpoint)) return true
        continue
      }
      const isOuterEndpoint = isStart ? index === 0 : index === edgeCount - 1
      if (!isOuterEndpoint) {
        if (vertexHit(endpoint)) return true
        continue
      }
      if (cap === 'round') {
        if (vertexHit(endpoint)) return true
      } else if (cap === 'square') {
        const length = Math.sqrt(length2)
        if (length === 0) continue
        const ux = dx / length
        const uy = dy / length
        const rx = px - endpoint.x
        const ry = py - endpoint.y
        const along = rx * ux + ry * uy
        const perp = Math.abs(rx * -uy + ry * ux)
        const outward = isStart ? -along : along
        if (outward >= -1e-9 && outward <= halfWidth + 1e-9 && perp <= halfWidth + 1e-9) return true
      }
    }
  }
  return false
}

function compositePixel(buffer: Uint8ClampedArray | Uint8Array, offset: number, sr: number, sg: number, sb: number, sa: number): void {
  if (sa <= 0) return
  if (sa >= 1) {
    buffer[offset] = sr
    buffer[offset + 1] = sg
    buffer[offset + 2] = sb
    buffer[offset + 3] = 255
    return
  }
  const da = buffer[offset + 3] / 255
  const outA = sa + da * (1 - sa)
  if (outA <= 0) {
    buffer[offset] = 0
    buffer[offset + 1] = 0
    buffer[offset + 2] = 0
    buffer[offset + 3] = 0
    return
  }
  const dr = buffer[offset]
  const dg = buffer[offset + 1]
  const db = buffer[offset + 2]
  const weight = da * (1 - sa)
  buffer[offset] = Math.round((sr * sa + dr * weight) / outA)
  buffer[offset + 1] = Math.round((sg * sa + dg * weight) / outA)
  buffer[offset + 2] = Math.round((sb * sa + db * weight) / outA)
  buffer[offset + 3] = Math.round(outA * 255)
}

function compositeLayer(target: Uint8ClampedArray | Uint8Array, layer: Uint8ClampedArray | Uint8Array, opacity: number): void {
  if (opacity <= 0) return
  for (let offset = 0; offset < target.length; offset += 4) {
    const alpha = layer[offset + 3] / 255
    if (alpha <= 0) continue
    compositePixel(target, offset, layer[offset], layer[offset + 1], layer[offset + 2], alpha * opacity)
  }
}

interface RenderContext {
  map: DeviceMap
  buffer: Uint8ClampedArray
  operations: number
  shouldCancel?: () => boolean
  checkCancel: () => void
  addOperations: (count: number) => void
}

function fillSubpaths(subpaths: Subpath[]): Subpath[] {
  return subpaths.filter((subpath) => subpath.points.length >= 3)
}

function boundsOf(points: Point[], pad: number, width: number, height: number): { x0: number; y0: number; x1: number; y1: number } {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const point of points) {
    if (point.x < minX) minX = point.x
    if (point.y < minY) minY = point.y
    if (point.x > maxX) maxX = point.x
    if (point.y > maxY) maxY = point.y
  }
  if (!Number.isFinite(minX)) return { x0: 0, y0: 0, x1: -1, y1: -1 }
  return {
    x0: Math.max(0, Math.floor(minX - pad)),
    y0: Math.max(0, Math.floor(minY - pad)),
    x1: Math.min(width - 1, Math.ceil(maxX + pad)),
    y1: Math.min(height - 1, Math.ceil(maxY + pad)),
  }
}

function paintFill(shape: SvgShape, subpaths: Subpath[], color: Rgba, opacity: number, ctx: RenderContext): void {
  const filled = fillSubpaths(subpaths)
  if (filled.length === 0) return
  const points = filled.flatMap((subpath) => subpath.points)
  const bounds = boundsOf(points, 0, ctx.map.width, ctx.map.height)
  if (bounds.x1 < bounds.x0 || bounds.y1 < bounds.y0) return
  const pixels = (bounds.x1 - bounds.x0 + 1) * (bounds.y1 - bounds.y0 + 1)
  ctx.addOperations(pixels * RASTER_SUPERSAMPLE * RASTER_SUPERSAMPLE)
  const samples = RASTER_SUPERSAMPLE * RASTER_SUPERSAMPLE
  const alphaBase = color.a * opacity
  for (let y = bounds.y0; y <= bounds.y1; y += 1) {
    if ((y & 31) === 0) ctx.checkCancel()
    for (let x = bounds.x0; x <= bounds.x1; x += 1) {
      let hits = 0
      for (let sy = 0; sy < RASTER_SUPERSAMPLE; sy += 1) {
        const py = y + (sy + 0.5) / RASTER_SUPERSAMPLE
        for (let sx = 0; sx < RASTER_SUPERSAMPLE; sx += 1) {
          const px = x + (sx + 0.5) / RASTER_SUPERSAMPLE
          if (pointInFill(px, py, filled, shape.paint.fillRule)) hits += 1
        }
      }
      if (hits > 0) {
        compositePixel(ctx.buffer, (y * ctx.map.width + x) * 4, color.r, color.g, color.b, alphaBase * (hits / samples))
      }
    }
  }
}

function paintStroke(shape: SvgShape, subpaths: Subpath[], color: Rgba, opacity: number, ctx: RenderContext): void {
  const halfWidth = (shape.paint.strokeWidth * ctx.map.scale) / 2
  if (halfWidth <= 0) return
  const edges = strokeEdges(subpaths, false)
  if (edges.length === 0) return
  const joinPolygons = buildJoinPolygons(subpaths, halfWidth, shape.paint.strokeLinejoin)
  const points = edges.flatMap((edge) => edge)
  const bounds = boundsOf(points, halfWidth * 1.5 + 1.5, ctx.map.width, ctx.map.height)
  if (bounds.x1 < bounds.x0 || bounds.y1 < bounds.y0) return
  const pixels = (bounds.x1 - bounds.x0 + 1) * (bounds.y1 - bounds.y0 + 1)
  ctx.addOperations(pixels * RASTER_SUPERSAMPLE * RASTER_SUPERSAMPLE)
  const samples = RASTER_SUPERSAMPLE * RASTER_SUPERSAMPLE
  const alphaBase = color.a * opacity
  for (let y = bounds.y0; y <= bounds.y1; y += 1) {
    if ((y & 31) === 0) ctx.checkCancel()
    for (let x = bounds.x0; x <= bounds.x1; x += 1) {
      let hits = 0
      for (let sy = 0; sy < RASTER_SUPERSAMPLE; sy += 1) {
        const py = y + (sy + 0.5) / RASTER_SUPERSAMPLE
        for (let sx = 0; sx < RASTER_SUPERSAMPLE; sx += 1) {
          const px = x + (sx + 0.5) / RASTER_SUPERSAMPLE
          if (pointInStroke(px, py, subpaths, halfWidth, shape.paint.strokeLinecap, joinPolygons)) hits += 1
        }
      }
      if (hits > 0) {
        compositePixel(ctx.buffer, (y * ctx.map.width + x) * 4, color.r, color.g, color.b, alphaBase * (hits / samples))
      }
    }
  }
}

function renderShape(shape: SvgShape, ctx: RenderContext): void {
  const subpaths = shapeSubpaths(shape, ctx.map)
  if (subpaths.length === 0) return
  if (shape.paint.fill !== null && shape.type !== 'line') {
    paintFill(shape, subpaths, shape.paint.fill, shape.paint.fillOpacity * shape.opacity, ctx)
  }
  if (shape.paint.stroke !== null) {
    paintStroke(shape, subpaths, shape.paint.stroke, shape.paint.strokeOpacity * shape.opacity, ctx)
  }
}

function renderNodes(nodes: SvgNode[], ctx: RenderContext, opacity: number): void {
  if (opacity <= 0) return
  if (opacity < 1) {
    const layer = new Uint8ClampedArray(ctx.buffer.length)
    const layerCtx: RenderContext = { ...ctx, buffer: layer }
    renderNodesDirect(nodes, layerCtx)
    compositeLayer(ctx.buffer, layer, opacity)
    return
  }
  renderNodesDirect(nodes, ctx)
}

function renderNodesDirect(nodes: SvgNode[], ctx: RenderContext): void {
  for (const node of nodes) {
    ctx.checkCancel()
    if (node.type === 'g') {
      if (node.children.length === 0 || node.opacity <= 0) continue
      if (node.opacity < 1) {
        const layer = new Uint8ClampedArray(ctx.buffer.length)
        const layerCtx: RenderContext = { ...ctx, buffer: layer }
        renderNodesDirect(node.children, layerCtx)
        compositeLayer(ctx.buffer, layer, node.opacity)
      } else {
        renderNodesDirect(node.children, ctx)
      }
    } else {
      renderShape(node, ctx)
    }
  }
}

export interface RenderSvgDocumentOptions {
  outputWidth: number
  background: string
  shouldCancel?: () => boolean
}

export interface RenderSvgDocumentResult {
  data: Uint8Array
  width: number
  height: number
  operations: number
  shapes: number
  nodes: number
  paths: number
  transparentPixels: number
  partialPixels: number
  opaquePixels: number
  scale: number
}

export function renderSvgDocumentToRgba(doc: SvgDocument, options: RenderSvgDocumentOptions): RenderSvgDocumentResult {
  const outputWidth = Math.trunc(options.outputWidth)
  if (!Number.isInteger(outputWidth) || outputWidth < 1 || outputWidth > MAX_SVG_RASTER_EDGE) {
    throw new ToolkitError('SVGRASTER-1004', `raster width must be 1..${MAX_SVG_RASTER_EDGE}`)
  }
  const scale = outputWidth / doc.viewBox.width
  const outputHeight = Math.max(1, Math.round(doc.viewBox.height * scale))
  if (outputHeight > MAX_SVG_RASTER_EDGE || outputWidth * outputHeight > MAX_SVG_RASTER_PIXELS) {
    throw new ToolkitError('SVGRASTER-1004', `raster output exceeds ${MAX_SVG_RASTER_EDGE}px edge or ${MAX_SVG_RASTER_PIXELS} pixels`)
  }
  const buffer = new Uint8ClampedArray(outputWidth * outputHeight * 4)
  if (options.background !== 'transparent') {
    const color = parseSvgColor(options.background)
    if (!color) throw new ToolkitError('SVGRASTER-1001', 'invalid background color')
    for (let offset = 0; offset < buffer.length; offset += 4) {
      buffer[offset] = color.r
      buffer[offset + 1] = color.g
      buffer[offset + 2] = color.b
      buffer[offset + 3] = 255
    }
  }
  const ctx: RenderContext = {
    map: {
      scale,
      offsetX: -doc.viewBox.x * scale,
      offsetY: -doc.viewBox.y * scale,
      width: outputWidth,
      height: outputHeight,
    },
    buffer,
    operations: 0,
    shouldCancel: options.shouldCancel,
    checkCancel: () => {
      if (options.shouldCancel?.()) throw new ToolkitError('SVGRASTER-9001', 'cancelled')
    },
    addOperations: (count: number) => {
      ctx.operations += count
      if (ctx.operations > MAX_SVG_RASTER_OPERATIONS) {
        throw new ToolkitError('SVGRASTER-1004', 'raster operation limit exceeded')
      }
    },
  }
  renderNodes(doc.children, ctx, doc.opacity)
  let transparentPixels = 0
  let partialPixels = 0
  let opaquePixels = 0
  for (let offset = 3; offset < buffer.length; offset += 4) {
    const alpha = buffer[offset]
    if (alpha === 0) transparentPixels += 1
    else if (alpha === 255) opaquePixels += 1
    else partialPixels += 1
  }
  let shapes = 0
  let paths = 0
  let nodes = 0
  const count = (list: SvgNode[]): void => {
    for (const node of list) {
      nodes += 1
      if (node.type === 'g') count(node.children)
      else {
        shapes += 1
        if (node.type === 'path') paths += 1
      }
    }
  }
  count(doc.children)
  return {
    data: new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength),
    width: outputWidth,
    height: outputHeight,
    operations: ctx.operations,
    shapes,
    nodes,
    paths,
    transparentPixels,
    partialPixels,
    opaquePixels,
    scale,
  }
}

export interface RasterizeSvgOptions {
  shouldCancel?: () => boolean
}

export interface RasterizeSvgRgbaResult {
  data: Uint8Array
  width: number
  height: number
  report: Omit<SvgRasterizeReport, 'outputBytes'> & { outputBytes: number }
}

export function rasterizeSvgToRgba(svgText: string, rawConfig: unknown, options: RasterizeSvgOptions = {}): Omit<RasterizeSvgRgbaResult, 'report'> & { report: Omit<SvgRasterizeReport, 'outputBytes'> } {
  const config = parseSvgRasterizeConfig(rawConfig)
  const doc = parseStaticSvg(svgText, { errorPrefix: 'SVGRASTER' })
  const outputWidth = Math.round(config.width * config.scale)
  if (outputWidth < 1 || outputWidth > MAX_SVG_RASTER_EDGE) {
    throw new ToolkitError('SVGRASTER-1004', `raster width ${outputWidth} exceeds ${MAX_SVG_RASTER_EDGE}px limit`)
  }
  const rendered = renderSvgDocumentToRgba(doc, {
    outputWidth,
    background: config.background,
    shouldCancel: options.shouldCancel,
  })
  return {
    data: rendered.data,
    width: rendered.width,
    height: rendered.height,
    report: {
      width: rendered.width,
      height: rendered.height,
      viewBoxWidth: doc.viewBox.width,
      viewBoxHeight: doc.viewBox.height,
      scale: Number(formatSvgNumber(rendered.scale, 6)),
      background: config.background,
      shapes: rendered.shapes,
      nodes: rendered.nodes,
      paths: rendered.paths,
      transparentPixels: rendered.transparentPixels,
      partialPixels: rendered.partialPixels,
      opaquePixels: rendered.opaquePixels,
      operations: rendered.operations,
      semantics: SVG_RASTERIZE_SEMANTICS,
    },
  }
}

export interface RasterizeSvgPngResult {
  png: Uint8Array
  report: SvgRasterizeReport
}

export function rasterizeSvgToPng(svgText: string, rawConfig: unknown, options: RasterizeSvgOptions = {}): RasterizeSvgPngResult {
  const raster = rasterizeSvgToRgba(svgText, rawConfig, options)
  const png = encodeRgbaPng(raster.width, raster.height, raster.data, 6)
  if (png.length > MAX_SVG_RASTER_OUTPUT_BYTES) throw new ToolkitError('SVGRASTER-1004', 'PNG output byte limit exceeded')
  return {
    png,
    report: { ...raster.report, outputBytes: png.length },
  }
}

/** Canonical XML serialization used by tests and strict round-trip checks. */
export function canonicalizeSvg(svgText: string, precision = 3): string {
  return serializeStaticSvg(parseStaticSvg(svgText, { errorPrefix: 'SVGRASTER' }), { precision })
}
