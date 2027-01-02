import { describe, expect, it } from 'vitest'

import {
  DEFAULT_VECTOR_TRACE_CONFIG,
  normalizeVectorTraceConfig,
  parseVectorTraceConfig,
  traceRgbaToSvg,
  VECTOR_TRACE_SEMANTICS,
  type VectorTraceResult,
} from './vector-trace'

function expectCode(run: () => unknown, code: string): void {
  let caught: unknown
  try {
    run()
  } catch (error) {
    caught = error
  }
  expect((caught as { code?: string } | undefined)?.code).toBe(code)
}


interface ParsedLoop {
  points: Array<{ x: number; y: number }>
  doubleArea: number
  bbox: { minX: number; maxX: number; minY: number; maxY: number }
}

interface ParsedPath {
  fill: string
  loops: ParsedLoop[]
}

function parseTraceSvg(svg: string): ParsedPath[] {
  const paths: ParsedPath[] = []
  for (const match of svg.matchAll(/<path fill="#([0-9a-f]{6})" fill-rule="evenodd" d="([^"]+)"\/>/g)) {
    const loops: ParsedLoop[] = []
    for (const segment of match[2].matchAll(/M(\d+) (\d+) L([^Z]+)Z/g)) {
      const points = [{ x: Number(segment[1]), y: Number(segment[2]) }]
      for (const pair of segment[3].split(' L')) {
        const [x, y] = pair.split(' ').map(Number)
        points.push({ x, y })
      }
      let doubleArea = 0
      let minX = Infinity
      let maxX = -Infinity
      let minY = Infinity
      let maxY = -Infinity
      for (let index = 0; index < points.length; index += 1) {
        const point = points[index]
        const next = points[(index + 1) % points.length]
        doubleArea += point.x * next.y - next.x * point.y
        minX = Math.min(minX, point.x)
        maxX = Math.max(maxX, point.x)
        minY = Math.min(minY, point.y)
        maxY = Math.max(maxY, point.y)
      }
      loops.push({ points, doubleArea, bbox: { minX, maxX, minY, maxY } })
    }
    paths.push({ fill: match[1], loops })
  }
  return paths
}

function makeImage(width: number, height: number, paint: (x: number, y: number) => [number, number, number, number]): Uint8Array {
  const data = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const pixel = paint(x, y)
      data.set(pixel, (y * width + x) * 4)
    }
  }
  return data
}

function shapeImage(): Uint8Array {
  return makeImage(8, 8, (x, y) => {
    if (x >= 2 && x <= 3 && y >= 2 && y <= 3) return [0, 0, 255, 255]
    if (x >= 1 && x <= 4 && y >= 1 && y <= 4) return [255, 0, 0, 255]
    if (x >= 6 && x <= 7 && y >= 6 && y <= 7) return [0, 255, 0, 255]
    return [0, 0, 0, 0]
  })
}

function expectSafeSvg(svg: string): void {
  expect(svg.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true)
  expect(svg.endsWith('</svg>\n')).toBe(true)
  expect(svg).not.toMatch(/<script|<image|<foreignObject|<iframe|href|xlink|onload|onerror|javascript:|<!DOCTYPE|<!ENTITY|data:|style=/i)
  const withoutNamespace = svg.replace('http://www.w3.org/2000/svg', '')
  expect(withoutNamespace).not.toMatch(/http:|https:|\/\//)
  expect(svg).toMatch(/^<\?xml version="1\.0" encoding="UTF-8"\?>\n<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="\d+" height="\d+" viewBox="0 0 \d+ \d+">\n(?:<path fill="#[0-9a-f]{6}" fill-rule="evenodd" d="[MLZ0-9 .]+"\/>\n)*<\/svg>\n$/)
}

describe('vector-trace core', () => {
  it('normalizes and validates trace configuration', () => {
    expect(normalizeVectorTraceConfig(undefined)).toEqual({ config: DEFAULT_VECTOR_TRACE_CONFIG, warnings: [] })
    expect(normalizeVectorTraceConfig({ colors: '4', simplify: '1.25', minArea: 3 })).toEqual({
      config: { colors: 4, simplify: 1.25, minArea: 3 },
      warnings: [],
    })
    expect(normalizeVectorTraceConfig({ colors: 1, simplify: 9, minArea: 1025 })).toEqual({
      config: DEFAULT_VECTOR_TRACE_CONFIG,
      warnings: [
        { field: 'colors', reason: 'expected-integer-2-32' },
        { field: 'simplify', reason: 'expected-number-0-8' },
        { field: 'minArea', reason: 'expected-integer-0-1024' },
      ],
    })
    expect(normalizeVectorTraceConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
    expect(parseVectorTraceConfig(undefined)).toEqual(DEFAULT_VECTOR_TRACE_CONFIG)
    for (const bad of ['bad', { colors: 1 }, { colors: 33 }, { colors: 2.5 }, { simplify: -0.1 }, { simplify: 8.1 }, { minArea: -1 }, { minArea: 1025 }, { minArea: 2.2 }]) {
      expectCode(() => parseVectorTraceConfig(bad), 'TRACE-1001')
    }
  })

  it('traces connected contours, holes, separate components and opaque color layers into safe integer SVG paths', () => {
    const result: VectorTraceResult = traceRgbaToSvg(shapeImage(), 8, 8, { colors: 3, simplify: 0.5, minArea: 1 })
    expect(result.report).toMatchObject({
      width: 8,
      height: 8,
      colors: 3,
      paletteEntries: 3,
      paths: 3,
      loops: 4,
      rawNodes: 40,
      nodes: 16,
      transparentPixels: 44,
      svgBytes: result.svg.length,
      semantics: VECTOR_TRACE_SEMANTICS,
    })
    expect(result.report.operations).toBeLessThanOrEqual(64_000_000)
    expectSafeSvg(result.svg)
    expect((result.svg.match(/<path /g) ?? []).length).toBe(3)
    expect(result.svg).not.toMatch(/<rect|<circle|<polygon|<polyline/)

    const paths = parseTraceSvg(result.svg)
    expect(paths.map((path) => path.fill).sort()).toEqual(['0000ff', '00ff00', 'ff0000'])
    const red = paths.find((path) => path.fill === 'ff0000')!
    expect(red.loops).toHaveLength(2)
    expect(red.loops.map((loop) => loop.doubleArea).sort((a, b) => a - b)).toEqual([-8, 32])
    expect(red.loops[0].bbox).toEqual({ minX: 1, maxX: 5, minY: 1, maxY: 5 })
    expect(red.loops[1].bbox).toEqual({ minX: 2, maxX: 4, minY: 2, maxY: 4 })
    const blue = paths.find((path) => path.fill === '0000ff')!
    expect(blue.loops).toHaveLength(1)
    expect(blue.loops[0].doubleArea).toBe(8)
    expect(blue.loops[0].bbox).toEqual({ minX: 2, maxX: 4, minY: 2, maxY: 4 })
    const green = paths.find((path) => path.fill === '00ff00')!
    expect(green.loops[0].bbox).toEqual({ minX: 6, maxX: 8, minY: 6, maxY: 8 })
    for (const path of paths) {
      for (const loop of path.loops) {
        expect(loop.points.length).toBeGreaterThanOrEqual(3)
        for (const point of loop.points) {
          expect(Number.isInteger(point.x)).toBe(true)
          expect(Number.isInteger(point.y)).toBe(true)
          expect(point.x).toBeGreaterThanOrEqual(0)
          expect(point.x).toBeLessThanOrEqual(8)
          expect(point.y).toBeGreaterThanOrEqual(0)
          expect(point.y).toBeLessThanOrEqual(8)
        }
      }
    }
    expect(traceRgbaToSvg(shapeImage(), 8, 8, { colors: 3, simplify: 0.5, minArea: 1 }).svg).toBe(result.svg)
  })

  it('simplifies closed contours with perpendicular distance and keeps at least a triangle', () => {
    const data = makeImage(16, 16, (x, y) => {
      const dx = x + 0.5 - 8
      const dy = y + 0.5 - 8
      return dx * dx + dy * dy <= 6.5 * 6.5 ? [20, 40, 200, 255] : [0, 0, 0, 0]
    })
    const exact = traceRgbaToSvg(data, 16, 16, { colors: 2, simplify: 0, minArea: 1 })
    const gentle = traceRgbaToSvg(data, 16, 16, { colors: 2, simplify: 1, minArea: 1 })
    const strong = traceRgbaToSvg(data, 16, 16, { colors: 2, simplify: 8, minArea: 1 })
    expect(exact.report.loops).toBe(1)
    expect(gentle.report.loops).toBe(1)
    expect(strong.report.loops).toBe(1)
    expect(exact.report.paletteEntries).toBe(1)
    expect(gentle.report.nodes).toBeLessThan(exact.report.nodes)
    expect(strong.report.nodes).toBeLessThanOrEqual(gentle.report.nodes)
    expect(strong.report.nodes).toBeGreaterThanOrEqual(3)
    for (const result of [exact, gentle, strong]) {
      expectSafeSvg(result.svg)
      const loops = parseTraceSvg(result.svg)[0].loops
      expect(loops).toHaveLength(1)
      expect(loops[0].points.length).toBe(result.report.nodes)
      expect(loops[0].points.length).toBeGreaterThanOrEqual(3)
      expect(Math.abs(loops[0].doubleArea)).toBeGreaterThan(0)
    }
    expect(strong.svg.length).toBeLessThan(exact.svg.length)
  })

  it('drops loops below minArea and counts 4-connectivity for diagonal pixels', () => {
    const data = makeImage(8, 8, (x, y) => {
      if (x >= 3 && x <= 4 && y >= 3 && y <= 4) return [255, 0, 0, 255]
      if ((x === 1 && y === 1) || (x === 6 && y === 6)) return [255, 0, 0, 255]
      return [0, 0, 0, 0]
    })
    const all = traceRgbaToSvg(data, 8, 8, { colors: 2, simplify: 0.5, minArea: 1 })
    expect(all.report).toMatchObject({ paths: 1, loops: 3, nodes: 12 })
    // Diagonal single pixels are 4-connected separate loops.
    const dropped = traceRgbaToSvg(data, 8, 8, { colors: 2, simplify: 0.5, minArea: 2 })
    expect(dropped.report).toMatchObject({ paths: 1, loops: 1, nodes: 4 })
    expect(parseTraceSvg(dropped.svg)[0].loops[0].bbox).toEqual({ minX: 3, maxX: 5, minY: 3, maxY: 5 })
  })

  it('limits color layers and treats alpha below 128 as transparent without reading hidden RGB', () => {
    const gradient = makeImage(16, 16, (x, y) => [x * 16, y * 16, (x + y) * 8, 255])
    const limited = traceRgbaToSvg(gradient, 16, 16, { colors: 2, simplify: 0.5, minArea: 1 })
    expect(limited.report.colors).toBe(2)
    expect(limited.report.paletteEntries).toBeLessThanOrEqual(2)
    expect(limited.report.paths).toBeLessThanOrEqual(2)
    expect(new Set(parseTraceSvg(limited.svg).map((path) => path.fill)).size).toBeLessThanOrEqual(2)
    expectSafeSvg(limited.svg)

    const hidden = makeImage(4, 4, (x, y) => {
      if (x === 1 && y === 1) return [0, 0, 255, 255]
      if (x === 2 && y === 2) return [255, 0, 0, 100]
      if (x === 3 && y === 3) return [0, 200, 0, 255]
      return [255, 0, 255, 0]
    })
    const traced = traceRgbaToSvg(hidden, 4, 4, { colors: 2, simplify: 0, minArea: 1 })
    expect(traced.report).toMatchObject({ paletteEntries: 2, paths: 2, transparentPixels: 14 })
    expect(traced.svg).toContain('#0000ff')
    expect(traced.svg).toContain('#00c800')
    expect(traced.svg).not.toContain('#ff0000')
    expect(traced.svg).not.toContain('#ff00ff')
  })

  it('rejects invalid input/config, enforces complexity limits and supports cancellation', () => {
    const pixel = Uint8Array.from([255, 0, 0, 255])
    expectCode(() => traceRgbaToSvg(pixel, 0, 1, {}), 'TRACE-1002')
    expectCode(() => traceRgbaToSvg(new Uint8Array(3), 1, 1, {}), 'TRACE-1002')
    expectCode(() => traceRgbaToSvg(pixel, 1, 1, 'bad'), 'TRACE-1001')
    expectCode(() => traceRgbaToSvg(pixel, 1, 1, { colors: 1 }), 'TRACE-1001')
    expectCode(() => traceRgbaToSvg(pixel, 3000, 1, {}), 'TRACE-1004')
    expectCode(() => traceRgbaToSvg(new Uint8Array(1), 1025, 1025, {}), 'TRACE-1004')

    const checker = makeImage(256, 256, (x, y) => ((x + y) % 2 === 0 ? [255, 0, 0, 255] : [0, 0, 255, 255]))
    expectCode(() => traceRgbaToSvg(checker, 256, 256, { colors: 2, simplify: 0, minArea: 1 }), 'TRACE-1004')
    expectCode(() => traceRgbaToSvg(shapeImage(), 8, 8, {}, { shouldCancel: () => true }), 'TRACE-9001')
    let calls = 0
    expectCode(() => traceRgbaToSvg(shapeImage(), 8, 8, {}, { shouldCancel: () => (calls += 1) >= 2 }), 'TRACE-9001')
  })
})
