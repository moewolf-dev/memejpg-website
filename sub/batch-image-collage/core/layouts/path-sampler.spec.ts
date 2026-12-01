import { describe, expect, it } from 'vitest'

import {
  fillPointsInside,
  flattenPath,
  offsetPolygon,
  parsePathData,
  polygonArea,
  polygonLength,
  resampleByLength,
} from './path-sampler'

const SQUARE = 'M 0 0 L 100 0 L 100 100 L 0 100 Z'
const CIRCLE = 'M 50 5 A 45 45 0 1 1 50 95 A 45 45 0 1 1 50 5 Z'

describe('parsePathData', () => {
  it('parses the commands our shapes use', () => {
    const commands = parsePathData(SQUARE)
    expect(commands.map((c) => c.type)).toEqual(['M', 'L', 'L', 'L', 'Z'])
  })

  it('supports relative commands and keeps them relative', () => {
    const commands = parsePathData('m 10 10 l 5 0 v 5 h -5 z')
    expect(commands.map((c) => c.type)).toEqual(['M', 'L', 'V', 'H', 'Z'])
    expect(commands.every((c) => c.relative === true)).toBe(true)
  })

  it('expands implicit repetition after moveto', () => {
    const commands = parsePathData('M 0 0 10 0 10 10')
    expect(commands.map((c) => c.type)).toEqual(['M', 'L', 'L'])
  })

  it('rejects malformed input instead of guessing', () => {
    expect(() => parsePathData('')).toThrow(/empty/)
    expect(() => parsePathData('M 0')).toThrow(/expects 2/)
    expect(() => parsePathData('X 1 2')).toThrow(/unsupported/)
    expect(() => parsePathData('10 10')).toThrow(/before a command/)
  })
})

describe('flattenPath', () => {
  it('flattens a square into five points including the closing vertex', () => {
    const points = flattenPath(parsePathData(SQUARE))
    expect(points).toHaveLength(5)
    expect(points[0]).toEqual({ x: 0, y: 0 })
    expect(points[4]).toEqual({ x: 0, y: 0 })
  })

  it('approximates a circle radius within tolerance', () => {
    const points = flattenPath(parsePathData(CIRCLE), 64)
    const radii = points.map((point) => Math.hypot(point.x - 50, point.y - 50))
    for (const radius of radii) {
      expect(radius).toBeGreaterThan(44.5)
      expect(radius).toBeLessThan(45.5)
    }
  })

  it('is deterministic for the same path', () => {
    expect(flattenPath(parsePathData(CIRCLE))).toEqual(flattenPath(parsePathData(CIRCLE)))
  })
})

describe('resampleByLength', () => {
  it('returns exactly the requested number of samples', () => {
    const square = flattenPath(parsePathData(SQUARE))
    for (const count of [1, 3, 8, 40]) {
      expect(resampleByLength(square, count)).toHaveLength(count)
    }
  })

  it('spaces samples evenly along the perimeter', () => {
    const square = flattenPath(parsePathData(SQUARE))
    const samples = resampleByLength(square, 4, true)
    // Corners of a 100x100 square sampled every quarter perimeter.
    const rounded = samples.map((sample) => [Math.round(sample.x), Math.round(sample.y)])
    expect(rounded).toEqual([
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ])
  })

  it('does not repeat the start point for closed paths', () => {
    const square = flattenPath(parsePathData(SQUARE))
    const samples = resampleByLength(square, 8, true)
    const first = samples[0]
    const last = samples[samples.length - 1]
    expect(Math.hypot(first.x - last.x, first.y - last.y)).toBeGreaterThan(1)
  })

  it('reports a tangent along the direction of travel', () => {
    const square = flattenPath(parsePathData(SQUARE))
    const samples = resampleByLength(square, 4, true)
    expect(samples[0].tangent).toBeCloseTo(0, 5)
    expect(samples[1].tangent).toBeCloseTo(Math.PI / 2, 5)
    expect(samples[2].tangent).toBeCloseTo(Math.PI, 5)
  })

  it('degrades safely on a degenerate path', () => {
    expect(resampleByLength([], 4)).toEqual([])
    expect(resampleByLength([{ x: 1, y: 1 }], 4)).toEqual([])
    expect(
      resampleByLength(
        [
          { x: 1, y: 1 },
          { x: 1, y: 1 },
        ],
        3,
      ),
    ).toEqual([])
  })

  it('handles zero and negative counts', () => {
    const square = flattenPath(parsePathData(SQUARE))
    expect(resampleByLength(square, 0)).toEqual([])
    expect(resampleByLength(square, -3)).toEqual([])
  })
})

describe('polygon helpers', () => {
  it('computes perimeter and area of a square', () => {
    const square = flattenPath(parsePathData(SQUARE)).slice(0, 4)
    expect(polygonLength(square)).toBeCloseTo(300, 5)
    expect(polygonArea(square)).toBeCloseTo(10_000, 5)
  })

  it('fills a polygon with interior points only', () => {
    const square = flattenPath(parsePathData(SQUARE)).slice(0, 4)
    const points = fillPointsInside(square, 10)
    expect(points.length).toBeGreaterThan(50)
    for (const point of points) {
      expect(point.x).toBeGreaterThan(0)
      expect(point.x).toBeLessThan(100)
      expect(point.y).toBeGreaterThan(0)
      expect(point.y).toBeLessThan(100)
    }
  })

  it('returns no fill points for degenerate input', () => {
    expect(fillPointsInside([], 10)).toEqual([])
    expect(fillPointsInside([{ x: 0, y: 0 }], 10)).toEqual([])
    expect(fillPointsInside([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ], 0)).toEqual([])
  })

  it('offsets points toward the centroid and back', () => {
    const square = flattenPath(parsePathData(SQUARE)).slice(0, 4)
    const inward = offsetPolygon(square, 10)
    const back = offsetPolygon(inward, -10)
    for (let index = 0; index < square.length; index += 1) {
      expect(back[index].x).toBeCloseTo(square[index].x, 5)
      expect(back[index].y).toBeCloseTo(square[index].y, 5)
    }
  })

  it('does not mutate the input when offsetting', () => {
    const square = flattenPath(parsePathData(SQUARE)).slice(0, 4)
    const copy = JSON.parse(JSON.stringify(square))
    offsetPolygon(square, 5)
    expect(square).toEqual(copy)
  })
})
