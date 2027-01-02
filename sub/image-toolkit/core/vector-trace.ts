import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'
import { quantizeRgbaPixels } from './quantize'

export const MIN_TRACE_COLORS = 2
export const MAX_TRACE_COLORS = 32
export const MIN_TRACE_SIMPLIFY = 0
export const MAX_TRACE_SIMPLIFY = 8
export const MIN_TRACE_MIN_AREA = 0
export const MAX_TRACE_MIN_AREA = 1024
export const MAX_TRACE_EDGE = 2048
export const MAX_TRACE_PIXELS = 1_000_000
export const MAX_TRACE_LOOPS = 4096
export const MAX_TRACE_EDGES = 500_000
export const MAX_TRACE_NODES = 200_000
export const MAX_TRACE_OUTPUT_BYTES = 4 * 1024 * 1024
export const MAX_TRACE_OPERATIONS = 64_000_000
export const TRACE_ALPHA_THRESHOLD = 128
export const VECTOR_TRACE_SEMANTICS =
  'independent raster-to-SVG tracing: pixels with alpha<128 are transparent (holes/background, no hidden RGB read) while opaque pixels are quantized to <=colors deterministic median-cut opaque labels (transparent is not counted in colors); for each label the union of pixel cells is contour-traced along the integer lattice (4-connected, right-turn resolution at diagonal saddles) into closed polygonal loops including holes; collinear vertices are removed then closed-loop Visvalingam-style perpendicular-distance simplification (simplify tolerance px, never below 3 vertices); loops whose |area| < minArea are dropped; each color layer becomes one <path fill="#rrggbb" fill-rule="evenodd" d="M...L...Z ..."/> combining its outer contours and holes; output is self-generated ASCII-only SVG with integer coordinate whitelist, no per-pixel rectangles, no embedded raster image, no edge image, no scripts, no external links/hrefs, no metadata, no innerHTML; limits colors/edge/pixels/loops/edges/nodes/operations/output bytes; not a colored-pixel grid or image embedding'

export interface VectorTraceConfig {
  colors: number
  simplify: number
  minArea: number
}

export const DEFAULT_VECTOR_TRACE_CONFIG: VectorTraceConfig = {
  colors: 8,
  simplify: 0.5,
  minArea: 1,
}

export interface VectorTraceOptions {
  shouldCancel?: () => boolean
}

export interface VectorTraceReport {
  width: number
  height: number
  colors: number
  paletteEntries: number
  paths: number
  loops: number
  rawNodes: number
  nodes: number
  transparentPixels: number
  operations: number
  svgBytes: number
  semantics: string
}

export interface VectorTraceResult {
  svg: string
  report: VectorTraceReport
}

interface Point {
  x: number
  y: number
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function isColors(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_TRACE_COLORS && value <= MAX_TRACE_COLORS
}

function isSimplify(value: number): boolean {
  return Number.isFinite(value) && value >= MIN_TRACE_SIMPLIFY && value <= MAX_TRACE_SIMPLIFY
}

function isMinArea(value: number): boolean {
  return Number.isInteger(value) && value >= MIN_TRACE_MIN_AREA && value <= MAX_TRACE_MIN_AREA
}

export function normalizeVectorTraceConfig(
  input: unknown,
  base: VectorTraceConfig = DEFAULT_VECTOR_TRACE_CONFIG,
): { config: VectorTraceConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.colors !== undefined) {
    const value = toNumber(patch.colors)
    if (isColors(value)) config.colors = value
    else warnings.push({ field: 'colors', reason: `expected-integer-${MIN_TRACE_COLORS}-${MAX_TRACE_COLORS}` })
  }
  if (patch.simplify !== undefined) {
    const value = toNumber(patch.simplify)
    if (isSimplify(value)) config.simplify = value
    else warnings.push({ field: 'simplify', reason: `expected-number-${MIN_TRACE_SIMPLIFY}-${MAX_TRACE_SIMPLIFY}` })
  }
  if (patch.minArea !== undefined) {
    const value = toNumber(patch.minArea)
    if (isMinArea(value)) config.minArea = value
    else warnings.push({ field: 'minArea', reason: `expected-integer-${MIN_TRACE_MIN_AREA}-${MAX_TRACE_MIN_AREA}` })
  }
  return { config, warnings }
}

export function parseVectorTraceConfig(input: unknown): VectorTraceConfig {
  if (input == null) return { ...DEFAULT_VECTOR_TRACE_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('TRACE-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: VectorTraceConfig = { ...DEFAULT_VECTOR_TRACE_CONFIG }
  if (patch.colors !== undefined) {
    const value = toNumber(patch.colors)
    if (!isColors(value)) throw new E('TRACE-1001', `colors must be an integer ${MIN_TRACE_COLORS}..${MAX_TRACE_COLORS}`)
    config.colors = value
  }
  if (patch.simplify !== undefined) {
    const value = toNumber(patch.simplify)
    if (!isSimplify(value)) throw new E('TRACE-1001', `simplify must be a number ${MIN_TRACE_SIMPLIFY}..${MAX_TRACE_SIMPLIFY}`)
    config.simplify = value
  }
  if (patch.minArea !== undefined) {
    const value = toNumber(patch.minArea)
    if (!isMinArea(value)) throw new E('TRACE-1001', `minArea must be an integer ${MIN_TRACE_MIN_AREA}..${MAX_TRACE_MIN_AREA}`)
    config.minArea = value
  }
  return config
}

function hexColor(r: number, g: number, b: number): string {
  const channel = (value: number) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0')
  return `#${channel(r)}${channel(g)}${channel(b)}`
}

function nextVertex(key: number, dir: number, stride: number): number {
  if (dir === 0) return key + 1
  if (dir === 1) return key + stride
  if (dir === 2) return key - 1
  return key - stride
}

function signedDoubleArea(points: Point[]): number {
  let area = 0
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index]
    const next = points[(index + 1) % points.length]
    area += current.x * next.y - next.x * current.y
  }
  return area
}

function removeCollinear(points: Point[]): Point[] {
  if (points.length <= 3) return points.slice()
  const kept: Point[] = []
  for (let index = 0; index < points.length; index += 1) {
    const previous = points[(index + points.length - 1) % points.length]
    const current = points[index]
    const next = points[(index + 1) % points.length]
    const cross = (current.x - previous.x) * (next.y - current.y) - (current.y - previous.y) * (next.x - current.x)
    const dot = (current.x - previous.x) * (next.x - current.x) + (current.y - previous.y) * (next.y - current.y)
    if (cross === 0 && dot > 0) continue
    kept.push(current)
  }
  return kept.length >= 3 ? kept : points.slice()
}

function pointSegmentDistance(point: Point, a: Point, b: Point): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lengthSquared = dx * dx + dy * dy
  if (lengthSquared === 0) return Math.hypot(point.x - a.x, point.y - a.y)
  const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared))
  const px = a.x + t * dx
  const py = a.y + t * dy
  return Math.hypot(point.x - px, point.y - py)
}

interface HeapEntry {
  distance: number
  index: number
  prev: number
  next: number
}

function simplifyClosedLoop(
  points: Point[],
  tolerance: number,
  tick: (units: number) => void,
  shouldCancel?: () => boolean,
): Point[] {
  const count = points.length
  if (count <= 4 || tolerance <= 0) return points.slice()
  const previous = new Int32Array(count)
  const next = new Int32Array(count)
  const alive = new Uint8Array(count).fill(1)
  for (let index = 0; index < count; index += 1) {
    previous[index] = (index + count - 1) % count
    next[index] = (index + 1) % count
  }
  const heap: HeapEntry[] = []
  const less = (a: HeapEntry, b: HeapEntry) => a.distance < b.distance || (a.distance === b.distance && a.index < b.index)
  const swap = (a: number, b: number) => {
    const temp = heap[a]
    heap[a] = heap[b]
    heap[b] = temp
  }
  const push = (entry: HeapEntry) => {
    heap.push(entry)
    let at = heap.length - 1
    while (at > 0) {
      const parent = (at - 1) >> 1
      if (!less(heap[at], heap[parent])) break
      swap(at, parent)
      at = parent
    }
  }
  const pop = (): HeapEntry | undefined => {
    if (heap.length === 0) return undefined
    const top = heap[0]
    const last = heap.pop()!
    if (heap.length > 0) {
      heap[0] = last
      let at = 0
      for (;;) {
        const left = at * 2 + 1
        const right = left + 1
        let smallest = at
        if (left < heap.length && less(heap[left], heap[smallest])) smallest = left
        if (right < heap.length && less(heap[right], heap[smallest])) smallest = right
        if (smallest === at) break
        swap(at, smallest)
        at = smallest
      }
    }
    return top
  }
  const enqueue = (index: number) => {
    const p = previous[index]
    const n = next[index]
    const distance = pointSegmentDistance(points[index], points[p], points[n])
    if (distance <= tolerance) push({ distance, index, prev: p, next: n })
  }
  for (let index = 0; index < count; index += 1) enqueue(index)
  let remaining = count
  let popped = 0
  for (;;) {
    const entry = pop()
    if (!entry || entry.distance > tolerance || remaining <= 3) break
    popped += 1
    if ((popped & 4095) === 0) {
      tick(4096)
      if (shouldCancel?.()) throw new E('TRACE-9001', 'cancelled')
    }
    const index = entry.index
    if (!alive[index] || previous[index] !== entry.prev || next[index] !== entry.next) continue
    alive[index] = 0
    remaining -= 1
    next[entry.prev] = entry.next
    previous[entry.next] = entry.prev
    if (remaining > 3) {
      enqueue(entry.prev)
      enqueue(entry.next)
    }
  }
  if (remaining < 3) return points.slice()
  const result: Point[] = []
  let start = 0
  while (start < count && !alive[start]) start += 1
  if (start >= count) return points.slice()
  let cursor = start
  do {
    result.push(points[cursor])
    cursor = next[cursor]
  } while (cursor !== start)
  return result.length >= 3 ? result : points.slice()
}

/** Trace opaque color regions of RGBA pixels into a safe self-generated SVG path document. */
export function traceRgbaToSvg(
  data: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  rawConfig: unknown,
  options: VectorTraceOptions = {},
): VectorTraceResult {
  if (options.shouldCancel?.()) throw new E('TRACE-9001', 'cancelled')
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new E('TRACE-1002', 'invalid source dimensions')
  }
  if (width > MAX_TRACE_EDGE || height > MAX_TRACE_EDGE || width * height > MAX_TRACE_PIXELS) {
    throw new E('TRACE-1004', `image exceeds ${MAX_TRACE_EDGE}px edge or ${MAX_TRACE_PIXELS} pixels`)
  }
  const pixelCount = width * height
  if (!(data instanceof Uint8Array) && !(data instanceof Uint8ClampedArray)) throw new E('TRACE-1001', 'pixel buffer must be a byte array')
  if (data.length < pixelCount * 4) throw new E('TRACE-1002', 'pixel buffer is too short')
  const config = parseVectorTraceConfig(rawConfig)
  let operations = 0
  const tick = (units: number) => {
    operations += units
    if (!Number.isFinite(operations) || operations > MAX_TRACE_OPERATIONS) throw new E('TRACE-1004', 'operation limit exceeded')
  }
  tick(pixelCount * 4)
  let transparentPixels = 0
  for (let index = 0; index < pixelCount; index += 1) {
    if (data[index * 4 + 3] < TRACE_ALPHA_THRESHOLD) transparentPixels += 1
  }
  const hasTransparent = transparentPixels > 0
  const quantized = quantizeRgbaPixels(
    data,
    pixelCount,
    hasTransparent ? config.colors + 1 : config.colors,
    hasTransparent ? { reserveTransparent: true, binaryThreshold: TRACE_ALPHA_THRESHOLD } : {},
  )
  tick(quantized.operations)
  const palette = quantized.palette
  const labels = new Int16Array(pixelCount)
  const counts = new Uint32Array(palette.length)
  let presentColors = 0
  for (let index = 0; index < pixelCount; index += 1) {
    const alpha = data[index * 4 + 3]
    const label = hasTransparent && alpha < TRACE_ALPHA_THRESHOLD ? -1 : quantized.indices[index]
    labels[index] = label
    if (label >= 0) counts[label] += 1
  }
  for (let label = 0; label < counts.length; label += 1) if (counts[label] > 0) presentColors += 1
  tick(pixelCount * 2)
  const offsets = new Int32Array(palette.length + 1)
  for (let label = 0; label < palette.length; label += 1) offsets[label + 1] = offsets[label] + counts[label]
  const cursor = offsets.slice(0, palette.length)
  const opaquePixels = offsets[palette.length]
  const buckets = new Int32Array(opaquePixels)
  for (let index = 0; index < pixelCount; index += 1) {
    const label = labels[index]
    if (label < 0) continue
    buckets[cursor[label]] = index
    cursor[label] += 1
  }
  tick(opaquePixels)

  const stride = width + 1
  interface PathGroup {
    label: number
    color: string
    loops: Point[][]
    weight: number
  }
  const groups: PathGroup[] = []
  let loopCount = 0
  let rawNodes = 0
  let nodes = 0

  for (let label = 0; label < palette.length; label += 1) {
    if (counts[label] === 0) continue
    if (hasTransparent && label === 0) continue
    if (options.shouldCancel?.()) throw new E('TRACE-9001', 'cancelled')
    const edges = new Map<number, number[]>()
    let edgeCount = 0
    const addEdge = (key: number, dir: number) => {
      const existing = edges.get(key)
      if (existing) existing.push(dir)
      else edges.set(key, [dir])
      edgeCount += 1
      if (edgeCount > MAX_TRACE_EDGES) throw new E('TRACE-1004', 'trace edge complexity limit exceeded')
    }
    const start = offsets[label]
    const end = offsets[label + 1]
    for (let at = start; at < end; at += 1) {
      const index = buckets[at]
      const x = index % width
      const y = (index - x) / width
      if (y === 0 || labels[index - width] !== label) addEdge(y * stride + x, 0)
      if (x === width - 1 || labels[index + 1] !== label) addEdge(y * stride + x + 1, 1)
      if (y === height - 1 || labels[index + width] !== label) addEdge((y + 1) * stride + x + 1, 2)
      if (x === 0 || labels[index - 1] !== label) addEdge((y + 1) * stride + x, 3)
      if ((at - start) % 16384 === 16383) {
        tick(16384)
        if (options.shouldCancel?.()) throw new E('TRACE-9001', 'cancelled')
      }
    }
    tick(edgeCount * 2)
    const loops: Point[][] = []
    let weight = 0
    while (edges.size > 0) {
      if (options.shouldCancel?.()) throw new E('TRACE-9001', 'cancelled')
      const first = edges.entries().next()
      if (first.done) break
      const startKey = first.value[0]
      const startDirs = first.value[1]
      const firstDir = startDirs.shift()!
      if (startDirs.length === 0) edges.delete(startKey)
      const startX = startKey % stride
      const startY = (startKey - startX) / stride
      const raw: Point[] = [{ x: startX, y: startY }]
      let direction = firstDir
      let key = nextVertex(startKey, firstDir, stride)
      let guard = 0
      while (key !== startKey) {
        const x = key % stride
        const y = (key - x) / stride
        raw.push({ x, y })
        const dirs = edges.get(key)
        if (!dirs || dirs.length === 0) throw new E('TRACE-1002', 'open contour while tracing')
        const preferences = [(direction + 1) & 3, direction, (direction + 3) & 3, (direction + 2) & 3]
        let chosen = -1
        for (const candidate of preferences) {
          const foundAt = dirs.indexOf(candidate)
          if (foundAt >= 0) {
            chosen = candidate
            dirs.splice(foundAt, 1)
            break
          }
        }
        if (chosen < 0) throw new E('TRACE-1002', 'disconnected contour while tracing')
        if (dirs.length === 0) edges.delete(key)
        direction = chosen
        key = nextVertex(key, chosen, stride)
        guard += 1
        if (guard > MAX_TRACE_NODES + MAX_TRACE_EDGES) throw new E('TRACE-1004', 'contour walk limit exceeded')
      }
      tick(raw.length * 2)
      const doubleArea = signedDoubleArea(raw)
      if (Math.abs(doubleArea) < config.minArea * 2) continue
      loopCount += 1
      if (loopCount > MAX_TRACE_LOOPS) throw new E('TRACE-1004', 'trace loop complexity limit exceeded')
      rawNodes += raw.length
      const corners = removeCollinear(raw)
      const simplified = simplifyClosedLoop(corners, config.simplify, tick, options.shouldCancel)
      nodes += simplified.length
      if (nodes > MAX_TRACE_NODES) throw new E('TRACE-1004', 'trace node complexity limit exceeded')
      weight += Math.abs(doubleArea)
      loops.push(simplified)
    }
    if (loops.length > 0) {
      const entry = palette[label]
      groups.push({ label, color: hexColor(entry.r, entry.g, entry.b), loops, weight })
    }
  }
  groups.sort((a, b) => b.weight - a.weight || a.label - b.label)

  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
  ]
  for (const group of groups) {
    const segments: string[] = []
    for (const loop of group.loops) {
      const coordinates: string[] = []
      for (const point of loop) {
        if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) throw new E('TRACE-9001', 'non-finite generated coordinate')
        const x = Math.round(point.x)
        const y = Math.round(point.y)
        if (x < 0 || x > width || y < 0 || y > height) throw new E('TRACE-9001', 'generated coordinate outside viewBox')
        coordinates.push(`${x} ${y}`)
      }
      if (coordinates.length < 3) throw new E('TRACE-9001', 'degenerate generated contour')
      segments.push(`M${coordinates[0]} L${coordinates.slice(1).join(' L')}Z`)
    }
    lines.push(`<path fill="${group.color}" fill-rule="evenodd" d="${segments.join(' ')}"/>`)
  }
  lines.push('</svg>')
  const svg = `${lines.join('\n')}\n`
  const svgBytes = svg.length
  if (svgBytes > MAX_TRACE_OUTPUT_BYTES) throw new E('TRACE-1004', 'output SVG byte limit exceeded')
  const allowed = /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="\d+" height="\d+" viewBox="0 0 \d+ \d+">\n(?:<path fill="#[0-9a-f]{6}" fill-rule="evenodd" d="[MLZ0-9 .]+"\/>\n)*<\/svg>\n$/
  if (!allowed.test(svg)) throw new E('TRACE-9001', 'generated SVG failed safety validation')
  return {
    svg,
    report: {
      width,
      height,
      colors: config.colors,
      paletteEntries: presentColors,
      paths: groups.length,
      loops: loopCount,
      rawNodes,
      nodes,
      transparentPixels,
      operations,
      svgBytes,
      semantics: VECTOR_TRACE_SEMANTICS,
    },
  }
}
