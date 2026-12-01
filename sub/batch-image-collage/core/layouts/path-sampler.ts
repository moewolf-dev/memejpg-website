/**
 * Pure SVG path sampler (L-03a / L-13a).
 *
 * Why not use `SVGPathElement.getTotalLength()` / `getPointAtLength()`?
 * - those require the DOM, but layouts run inside a Web Worker;
 * - jsdom does not implement them, which would make the determinism tests lie;
 * - results can differ slightly per browser, breaking the L1 promise.
 *
 * So the path is parsed and flattened here with plain arithmetic. Only the
 * subset of commands we actually ship is supported; anything else throws with a
 * clear message instead of producing a silently wrong shape.
 */

export interface Point {
  x: number
  y: number
}

export interface SampledPoint extends Point {
  /** Tangent direction in radians, used for "rotate along path". */
  tangent: number
}

type CommandType = 'M' | 'L' | 'H' | 'V' | 'C' | 'Z' | 'A'

interface Command {
  type: CommandType
  values: number[]
  relative?: boolean
}

const SUPPORTED = new Set(['M', 'm', 'L', 'l', 'H', 'h', 'V', 'v', 'C', 'c', 'Z', 'z', 'A', 'a'])

export function parsePathData(data: string): Command[] {
  const tokens = data.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi)
  if (!tokens) throw new Error('svg path: empty path data')

  const commands: Command[] = []
  let index = 0
  let current: Command | null = null

  const arity: Record<CommandType, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, Z: 0, A: 7 }

  while (index < tokens.length) {
    const token = tokens[index]
    if (/^[a-zA-Z]$/.test(token)) {
      if (!SUPPORTED.has(token)) {
        throw new Error(`svg path: unsupported command "${token}"`)
      }
      const upper = token.toUpperCase() as CommandType
      current = { type: upper, values: [], relative: token !== token.toUpperCase() }
      commands.push(current)
      index += 1
      continue
    }

    if (!current) throw new Error('svg path: numbers before a command')

    const count = arity[current.type]
    if (current.values.length >= count) {
      // Implicit repetition: "M 0 0 10 10" means M followed by L.
      const nextType: CommandType = current.type === 'M' ? 'L' : current.type
      current = { type: nextType, values: [], relative: current.relative }
      commands.push(current)
    }

    current.values.push(Number(token))
    index += 1
  }

  for (const command of commands) {
    const expected = arity[command.type]
    if (command.values.length !== expected) {
      throw new Error(`svg path: "${command.type}" expects ${expected} numbers, got ${command.values.length}`)
    }
  }
  return commands
}

function isRelative(command: Command): boolean {
  return command.relative === true
}

function cubicAt(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const mt = 1 - t
  const a = mt * mt * mt
  const b = 3 * mt * mt * t
  const c = 3 * mt * t * t
  const d = t * t * t
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  }
}

/** Endpoint -> centre parameterisation from the SVG spec, appendix F.6.5. */
function arcToPoints(
  from: Point,
  rxInput: number,
  ryInput: number,
  rotationDeg: number,
  largeArc: boolean,
  sweep: boolean,
  to: Point,
  segments: number,
): Point[] {
  let rx = Math.abs(rxInput)
  let ry = Math.abs(ryInput)
  if (rx === 0 || ry === 0) return [to]

  const phi = (rotationDeg * Math.PI) / 180
  const cosPhi = Math.cos(phi)
  const sinPhi = Math.sin(phi)

  const dx = (from.x - to.x) / 2
  const dy = (from.y - to.y) / 2
  const x1 = cosPhi * dx + sinPhi * dy
  const y1 = -sinPhi * dx + cosPhi * dy

  const lambda = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry)
  if (lambda > 1) {
    const scale = Math.sqrt(lambda)
    rx *= scale
    ry *= scale
  }

  const sign = largeArc === sweep ? -1 : 1
  const numerator = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1
  const denominator = rx * rx * y1 * y1 + ry * ry * x1 * x1
  const coefficient = sign * Math.sqrt(Math.max(0, numerator / denominator))

  const cxPrime = (coefficient * rx * y1) / ry
  const cyPrime = (-coefficient * ry * x1) / rx

  const cx = cosPhi * cxPrime - sinPhi * cyPrime + (from.x + to.x) / 2
  const cy = sinPhi * cxPrime + cosPhi * cyPrime + (from.y + to.y) / 2

  const angle = (ux: number, uy: number, vx: number, vy: number): number => {
    const dot = ux * vx + uy * vy
    const len = Math.hypot(ux, uy) * Math.hypot(vx, vy)
    const ratio = len === 0 ? 0 : Math.min(1, Math.max(-1, dot / len))
    const base = Math.acos(ratio)
    return ux * vy - uy * vx < 0 ? -base : base
  }

  const startAngle = angle(1, 0, (x1 - cxPrime) / rx, (y1 - cyPrime) / ry)
  let deltaAngle = angle(
    (x1 - cxPrime) / rx,
    (y1 - cyPrime) / ry,
    (-x1 - cxPrime) / rx,
    (-y1 - cyPrime) / ry,
  )
  if (!sweep && deltaAngle > 0) deltaAngle -= Math.PI * 2
  if (sweep && deltaAngle < 0) deltaAngle += Math.PI * 2

  const points: Point[] = []
  const steps = Math.max(2, segments)
  for (let step = 1; step <= steps; step += 1) {
    const theta = startAngle + (deltaAngle * step) / steps
    const cosTheta = Math.cos(theta)
    const sinTheta = Math.sin(theta)
    points.push({
      x: cx + rx * cosTheta * cosPhi - ry * sinTheta * sinPhi,
      y: cy + rx * cosTheta * sinPhi + ry * sinTheta * cosPhi,
    })
  }
  return points
}

/**
 * Flattens a path into a single polyline. Curves use a fixed segment count so
 * the result is byte-identical across machines.
 */
export function flattenPath(commands: Command[], curveSegments = 32): Point[] {
  const points: Point[] = []
  let cursor: Point = { x: 0, y: 0 }
  let start: Point = { x: 0, y: 0 }

  const push = (point: Point) => {
    points.push(point)
    cursor = point
  }

  for (const command of commands) {
    const relative = isRelative(command)
    const v = command.values
    const rel = (x: number, y: number): Point =>
      relative ? { x: cursor.x + x, y: cursor.y + y } : { x, y }

    switch (command.type) {
      case 'M': {
        const point = rel(v[0], v[1])
        start = point
        push(point)
        break
      }
      case 'L': {
        push(rel(v[0], v[1]))
        break
      }
      case 'H': {
        push(relative ? { x: cursor.x + v[0], y: cursor.y } : { x: v[0], y: cursor.y })
        break
      }
      case 'V': {
        push(relative ? { x: cursor.x, y: cursor.y + v[0] } : { x: cursor.x, y: v[0] })
        break
      }
      case 'C': {
        const p1 = rel(v[0], v[1])
        const p2 = rel(v[2], v[3])
        const p3 = rel(v[4], v[5])
        for (let step = 1; step <= curveSegments; step += 1) {
          push(cubicAt(cursor, p1, p2, p3, step / curveSegments))
        }
        break
      }
      case 'A': {
        const target = rel(v[5], v[6])
        const arcPoints = arcToPoints(
          cursor,
          v[0],
          v[1],
          v[2],
          v[3] !== 0,
          v[4] !== 0,
          target,
          curveSegments,
        )
        arcPoints.forEach(push)
        break
      }
      case 'Z': {
        push({ ...start })
        break
      }
    }
  }
  return points
}

export function polygonLength(points: Point[]): number {
  let total = 0
  for (let i = 1; i < points.length; i += 1) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)
  }
  return total
}

/** Resamples a polyline at `count` equally spaced arc-length positions. */
export function resampleByLength(points: Point[], count: number, closed = true): SampledPoint[] {
  const list = closed ? [...points, points[0]] : points
  if (count <= 0 || list.length < 2) return []

  const lengths = [0]
  for (let i = 1; i < list.length; i += 1) {
    lengths.push(lengths[i - 1] + Math.hypot(list[i].x - list[i - 1].x, list[i].y - list[i - 1].y))
  }
  const total = lengths[lengths.length - 1]
  // A zero-length path has no perimeter to distribute images along; returning
  // coincident points would silently stack every image on one spot.
  if (total === 0) return []

  const samples: SampledPoint[] = []
  let segment = 0
  for (let index = 0; index < count; index += 1) {
    // Closed paths must not duplicate the start point as the last sample.
    const target = (total * index) / (closed ? count : Math.max(1, count - 1))
    // `<=` makes a sample that lands exactly on a vertex use the outgoing
    // edge, so rotated images follow the path instead of lagging one segment.
    while (segment < lengths.length - 2 && lengths[segment + 1] <= target) segment += 1
    const span = lengths[segment + 1] - lengths[segment]
    const t = span === 0 ? 0 : (target - lengths[segment]) / span
    const a = list[segment]
    const b = list[segment + 1]
    samples.push({
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      tangent: Math.atan2(b.y - a.y, b.x - a.x),
    })
  }
  return samples
}

export function polygonArea(points: Point[]): number {
  let area = 0
  for (let i = 0; i < points.length; i += 1) {
    const current = points[i]
    const next = points[(i + 1) % points.length]
    area += current.x * next.y - next.x * current.y
  }
  return Math.abs(area) / 2
}

/**
 * Points inside a closed polygon, filled row by row. `spacing` is in path units.
 * Used for the "fill" sampling mode of shape layouts.
 */
export function fillPointsInside(polygon: Point[], spacing: number): Point[] {
  if (polygon.length < 3 || spacing <= 0) return []

  const xs = polygon.map((p) => p.x)
  const ys = polygon.map((p) => p.y)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)

  const inside = (x: number, y: number): boolean => {
    let hit = false
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
      const a = polygon[i]
      const b = polygon[j]
      if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) {
        hit = !hit
      }
    }
    return hit
  }

  const points: Point[] = []
  for (let y = minY + spacing / 2; y < maxY; y += spacing) {
    for (let x = minX + spacing / 2; x < maxX; x += spacing) {
      if (inside(x, y)) points.push({ x, y })
    }
  }
  return points
}

/** Moves every point toward the polygon centroid; negative pushes outward. */
export function offsetPolygon(points: Point[], distance: number): Point[] {
  if (distance === 0 || points.length === 0) return points.map((p) => ({ ...p }))
  const cx = points.reduce((sum, p) => sum + p.x, 0) / points.length
  const cy = points.reduce((sum, p) => sum + p.y, 0) / points.length

  return points.map((point) => {
    const dx = cx - point.x
    const dy = cy - point.y
    const length = Math.hypot(dx, dy)
    if (length === 0) return { ...point }
    return {
      x: point.x + (dx / length) * distance,
      y: point.y + (dy / length) * distance,
    }
  })
}
