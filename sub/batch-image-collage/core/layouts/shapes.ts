/**
 * SVG-path shape layouts (P0: 23 star, 24 heart, 25 circle, 26 square,
 * 27 triangle; P1 adds 28–30).
 *
 * Adding a shape means adding one entry to `SHAPE_PATHS` — path data plus
 * metadata, never a new algorithm. That is the L-13g contract.
 *
 * Coordinates below are authored in a 100x100 viewBox; the sampler maps them
 * onto the canvas with a single uniform scale so the shape keeps its aspect.
 */

import { booleanParam, clampSlot, contentBox, numberParam, type LayoutDefinition } from '../../types/layout'
import {
  fillPointsInside,
  flattenPath,
  offsetPolygon,
  parsePathData,
  polygonArea,
  resampleByLength,
  type Point,
  type SampledPoint,
} from './path-sampler'

export const SHAPE_VIEWBOX = 100

export type ShapeSampleMode = 'outline' | 'fill'

interface ShapeSpec {
  id: string
  nameKey: string
  path: string
  /** Recommended slot count for the UI. */
  recommendedCount: number
  /** L-03 metadata, forwarded to the layout definition. */
  aspectSensitivity?: 'low' | 'medium' | 'high'
  seedSensitive?: boolean
  /** True for shapes that ship with the P1 extension set rather than P0. */
  p1?: boolean
}

export const SHAPE_PATHS: ShapeSpec[] = [
  {
    id: 'shape-star',
    nameKey: 'collage.layouts.shapeStar',
    // Five-point star, outer radius 45, inner radius 18.
    path: 'M 50 5 L 61.8 38.8 L 97.6 38.8 L 68.6 59.9 L 79.4 93.5 L 50 72.4 L 20.6 93.5 L 31.4 59.9 L 2.4 38.8 L 38.2 38.8 Z',
    recommendedCount: 20,
    aspectSensitivity: 'medium',
    seedSensitive: false,
  },
  {
    id: 'shape-heart',
    nameKey: 'collage.layouts.shapeHeart',
    path: 'M 50 90 C 18 68 6 52 6 34 C 6 20 17 10 30 10 C 39 10 46 15 50 22 C 54 15 61 10 70 10 C 83 10 94 20 94 34 C 94 52 82 68 50 90 Z',
    recommendedCount: 18,
    aspectSensitivity: 'medium',
    seedSensitive: false,
  },
  {
    id: 'shape-circle',
    nameKey: 'collage.layouts.shapeCircle',
    path: 'M 50 5 A 45 45 0 1 1 50 95 A 45 45 0 1 1 50 5 Z',
    recommendedCount: 16,
    aspectSensitivity: 'low',
    seedSensitive: false,
  },
  {
    id: 'shape-square',
    nameKey: 'collage.layouts.shapeSquare',
    path: 'M 6 6 L 94 6 L 94 94 L 6 94 Z',
    recommendedCount: 16,
    aspectSensitivity: 'low',
    seedSensitive: false,
  },
  {
    id: 'shape-triangle',
    nameKey: 'collage.layouts.shapeTriangle',
    path: 'M 50 5 L 95 88 L 5 88 Z',
    recommendedCount: 15,
    aspectSensitivity: 'medium',
    seedSensitive: false,
  },
  {
    id: 'shape-hexagon',
    p1: true,
    nameKey: 'collage.layouts.shapeHexagon',
    path: 'M 50 4 L 90 27 L 90 73 L 50 96 L 10 73 L 10 27 Z',
    recommendedCount: 14,
    aspectSensitivity: 'low',
    seedSensitive: false,
  },
  {
    id: 'shape-flower',
    p1: true,
    nameKey: 'collage.layouts.shapeFlower',
    path: 'M 50 50 C 56 38 62 26 74 26 C 86 26 92 38 86 48 C 96 50 98 64 88 70 C 92 82 80 90 70 84 C 64 96 48 96 44 84 C 32 90 20 82 24 70 C 14 64 16 50 26 48 C 20 38 26 26 38 26 C 46 26 46 38 50 50 Z',
    recommendedCount: 18,
    aspectSensitivity: 'medium',
    seedSensitive: false,
  },
  {
    id: 'shape-infinity',
    p1: true,
    nameKey: 'collage.layouts.shapeInfinity',
    path: 'M 50 50 C 58 34 72 22 84 30 C 98 39 96 61 84 70 C 72 78 58 66 50 50 C 42 34 28 22 16 30 C 2 39 4 61 16 70 C 28 78 42 66 50 50 Z',
    recommendedCount: 16,
    aspectSensitivity: 'medium',
    seedSensitive: false,
  },
]

/** Maps viewBox coordinates onto the canvas, centred, preserving aspect. */
function project(point: Point, box: { x: number; y: number; width: number; height: number }) {
  const scale = (Math.min(box.width, box.height) / SHAPE_VIEWBOX) * 0.96
  const originX = box.x + (box.width - SHAPE_VIEWBOX * scale) / 2
  const originY = box.y + (box.height - SHAPE_VIEWBOX * scale) / 2
  return { x: originX + point.x * scale, y: originY + point.y * scale }
}

function dedupe(points: Point[]): Point[] {
  const output: Point[] = []
  for (const point of points) {
    const last = output[output.length - 1]
    if (!last || Math.hypot(point.x - last.x, point.y - last.y) > 1e-6) output.push(point)
  }
  // A closed path usually repeats the first point at the end.
  const first = output[0]
  const last = output[output.length - 1]
  if (output.length > 1 && first && last && Math.hypot(first.x - last.x, first.y - last.y) < 1e-6) {
    output.pop()
  }
  return output
}

function distribute(count: number, rings: number): number[] {
  if (rings <= 1) return [count]
  // Outer rings are longer, so they receive proportionally more images.
  const weights = Array.from({ length: rings }, (_, index) => rings - index)
  const total = weights.reduce((sum, value) => sum + value, 0)
  const counts = weights.map((weight) => Math.max(1, Math.round((count * weight) / total)))
  // Fix rounding drift so the layout always places exactly `count` images.
  let drift = counts.reduce((sum, value) => sum + value, 0) - count
  let cursor = 0
  while (drift !== 0 && cursor < rings * 4) {
    const index = cursor % rings
    if (drift > 0 && counts[index] > 1) {
      counts[index] -= 1
      drift -= 1
    } else if (drift < 0) {
      counts[index] += 1
      drift += 1
    }
    cursor += 1
  }
  return counts
}

function sampleOutline(
  polygon: Point[],
  mode: ShapeSampleMode,
  count: number,
  nested: number,
): SampledPoint[] {
  if (mode === 'fill') {
    const area = polygonArea(polygon)
    let spacing = Math.sqrt(Math.max(area, 1) / Math.max(count, 1)) * 0.8
    let points = fillPointsInside(polygon, spacing)
    for (let attempt = 0; attempt < 8 && points.length < count; attempt += 1) {
      spacing *= 0.8
      points = fillPointsInside(polygon, spacing)
    }
    if (points.length === 0) return []
    // Sort by row already comes from the scanline; take an even stride so the
    // fill is not concentrated in the first rows.
    const step = Math.max(1, points.length / count)
    return Array.from({ length: Math.min(count, points.length) }, (_, index) => {
      const point = points[Math.min(points.length - 1, Math.floor(index * step))]
      return { x: point.x, y: point.y, tangent: 0 }
    })
  }

  const rings = Math.max(1, Math.min(4, 1 + nested))
  const perRing = distribute(count, rings)
  // Nested rings step inward by a fixed 10% of the viewBox, independent of the
  // canvas size, so the composition looks the same at every output resolution.
  const inwardStep = SHAPE_VIEWBOX / 10

  const samples: SampledPoint[] = []
  for (let ring = 0; ring < rings; ring += 1) {
    const ringPolygon = ring === 0 ? polygon : offsetPolygon(polygon, inwardStep * ring)
    if (ringPolygon.length < 2) continue
    samples.push(...resampleByLength(ringPolygon, perRing[ring], true))
  }

  // A closed, self-intersecting path (the infinity symbol) reaches its crossing
  // point twice, so exact duplicates must be dropped before padding — otherwise two
  // images land on the same pixel.
  const unique: SampledPoint[] = []
  const seen = new Set<string>()
  for (const sample of samples) {
    const key = `${sample.x.toFixed(3)},${sample.y.toFixed(3)}`
    if (seen.has(key)) continue
    seen.add(key)
    unique.push(sample)
  }

  // Trim or pad so the caller always receives exactly `count` samples. Padding
  // nudges repeats along x instead of stacking them, which keeps every slot
  // visually distinct even when the polygon offers fewer discrete points.
  const trimmed = unique.slice(0, count)
  while (trimmed.length < count && unique.length > 0) {
    const repeat = trimmed.length % unique.length
    const lap = Math.floor(trimmed.length / unique.length)
    const base = unique[repeat]
    trimmed.push({ ...base, x: base.x + lap * 0.5 })
  }
  return trimmed
}

/**
 * Procedural rose path for the flower shape (L-14b).
 *
 * The stored path is a hand-tuned five-petal flower and stays the default; a
 * `petals` parameter (3–8) switches to a generated rose, so the shape can be
 * adjusted without touching the sampler or any other shape's behaviour.
 */
export function flowerPath(petals: number): string {
  const count = Math.max(3, Math.min(8, Math.round(petals)))
  const steps = 120
  const centre = 50
  const points: string[] = []

  for (let index = 0; index <= steps; index += 1) {
    const angle = (index / steps) * Math.PI * 2 - Math.PI / 2
    const radius = 14 + 32 * Math.abs(Math.cos((count / 2) * angle))
    const x = centre + Math.cos(angle) * radius
    const y = centre + Math.sin(angle) * radius
    points.push(`${x.toFixed(2)} ${y.toFixed(2)}`)
  }
  return `M ${points[0]} L ${points.slice(1).join(' L ')} Z`
}

const DEFAULT_PETALS = 5

function createShapeLayout(spec: ShapeSpec): LayoutDefinition {
  return {
    id: spec.id,
    nameKey: spec.nameKey,
    category: 'shape',
    usesSvgPath: true,
    minCount: 3,
    maxCount: 30,
    recommendedCount: spec.recommendedCount,
    aspectSensitivity: spec.aspectSensitivity,
    seedSensitive: spec.seedSensitive,
    compute: (context) => {
      const box = contentBox(context)
      // Only the flower exposes a parameterised path; every other shape keeps its
      // stored path so existing baselines and behaviour stay identical.
      let path = spec.path
      if (spec.id === 'shape-flower') {
        const requested = context.params.petals
        if (typeof requested === 'number' && Number.isFinite(requested) && Math.round(requested) !== DEFAULT_PETALS) {
          path = flowerPath(requested)
        }
      }
      const commands = parsePathData(path)
      const polygon = dedupe(flattenPath(commands, 48))
      if (polygon.length < 3) return []

      const mode: ShapeSampleMode = context.params.mode === 'fill' ? 'fill' : 'outline'
      const rotate = booleanParam(context.params, 'rotate', true)
      const sizeRatio = numberParam(context.params, 'size', { min: 0.04, max: 0.4, fallback: 0.13 })
      const nested = numberParam(context.params, 'nested', { min: 0, max: 3, fallback: 0 })
      const count = Math.max(1, context.count)

      const samples = sampleOutline(polygon, mode, count, nested)
      const baseSize = Math.max(8, Math.min(box.width, box.height) * sizeRatio)

      return samples.map((sample, index) => {
        const projected = project(sample, box)
        const size = baseSize
        const rotation = rotate && mode === 'outline' ? (sample.tangent * 180) / Math.PI : 0
        return clampSlot(
          {
            x: projected.x - size / 2,
            y: projected.y - size / 2,
            width: size,
            height: size,
            rotation,
            depth: index,
          },
          context.width,
          context.height,
        )
      })
    },
  }
}

export const SHAPE_LAYOUTS: LayoutDefinition[] = SHAPE_PATHS.map(createShapeLayout)

/** The five shapes that ship in P0 (D-14). */
export const P0_SHAPE_LAYOUTS: LayoutDefinition[] = SHAPE_PATHS.filter((spec) => spec.p1 !== true).map(createShapeLayout)

/** Hexagon, flower and infinity — P1 extension (L-14a). */
export const EXTENDED_SHAPE_LAYOUTS: LayoutDefinition[] = SHAPE_PATHS.filter((spec) => spec.p1 === true).map(
  createShapeLayout,
)
