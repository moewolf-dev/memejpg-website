import { inflateSync } from 'node:zlib'

import { describe, expect, it } from 'vitest'

import {
  DEFAULT_SVG_RASTERIZE_CONFIG,
  MAX_SVG_RASTER_EDGE,
  normalizeSvgRasterizeConfig,
  parseSvgRasterizeConfig,
  rasterizeSvgToPng,
  rasterizeSvgToRgba,
  SVG_RASTERIZE_SEMANTICS,
} from './svg-rasterize'
import { parseStaticSvg } from './svg-static'

function expectCode(run: () => unknown, code: string): void {
  let caught: unknown
  try {
    run()
  } catch (error) {
    caught = error
  }
  expect((caught as { code?: string } | undefined)?.code).toBe(code)
}

function decodePng(bytes: Uint8Array): { width: number; height: number; pixels: number[] } {
  expect(Array.from(bytes.slice(0, 8))).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  let offset = 8
  let width = 0
  let height = 0
  let colorType = 0
  const idat: number[] = []
  while (offset + 12 <= bytes.length) {
    const length = ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0
    const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7])
    const data = bytes.subarray(offset + 8, offset + 8 + length)
    if (type === 'IHDR') {
      width = ((data[0] << 24) | (data[1] << 16) | (data[2] << 8) | data[3]) >>> 0
      height = ((data[4] << 24) | (data[5] << 16) | (data[6] << 8) | data[7]) >>> 0
      colorType = data[9]
    } else if (type === 'IDAT') {
      idat.push(...data)
    } else if (type === 'IEND') break
    offset += 12 + length
  }
  expect(colorType).toBe(6)
  const raw = inflateSync(Uint8Array.from(idat))
  const stride = width * 4
  const pixels: number[] = []
  for (let y = 0; y < height; y += 1) {
    const row = y * (stride + 1)
    expect(raw[row]).toBe(0)
    for (let x = 0; x < stride; x += 1) pixels.push(raw[row + 1 + x])
  }
  return { width, height, pixels }
}

function pixel(data: number[] | Uint8Array, width: number, x: number, y: number): number[] {
  const at = (y * width + x) * 4
  return [data[at], data[at + 1], data[at + 2], data[at + 3]]
}

describe('svg-rasterize config and strict parsing', () => {
  it('normalizes and validates raster config', () => {
    expect(normalizeSvgRasterizeConfig(undefined)).toEqual({ config: DEFAULT_SVG_RASTERIZE_CONFIG, warnings: [] })
    expect(normalizeSvgRasterizeConfig({ width: '128', scale: '2.5', background: '#ABC' })).toEqual({
      config: { width: 128, scale: 2.5, background: '#aabbcc' },
      warnings: [],
    })
    expect(normalizeSvgRasterizeConfig({ width: 0, scale: 9, background: 'url(x)' }).warnings).toEqual([
      { field: 'width', reason: 'expected-integer-1-4096' },
      { field: 'scale', reason: 'expected-number-0.1-8' },
      { field: 'background', reason: 'expected-transparent-or-hex' },
    ])
    expect(parseSvgRasterizeConfig(undefined)).toEqual(DEFAULT_SVG_RASTERIZE_CONFIG)
    for (const bad of ['bad', { width: 0 }, { width: 4097 }, { scale: 0.01 }, { scale: 9 }, { background: 'blue' }]) {
      expectCode(() => parseSvgRasterizeConfig(bad), 'SVGRASTER-1001')
    }
  })

  it('rejects scripts, events, external references, CSS, embedded images, animation, DTD/entities, namespaces and transforms', () => {
    const bad = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><script>alert(1)</script></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="1" height="1" onclick="alert(1)"/></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><image href="https://example.com/x.png" width="1" height="1"/></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><use href="#x"/></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><a href="javascript:alert(1)"><rect width="1" height="1"/></a></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><style>rect{fill:red}</style><rect width="1" height="1"/></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="1" height="1" style="fill:url(http://x)"/></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="1" height="1" class="x"/></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="1" height="1" fill="url(#g)"/></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><defs><linearGradient id="g"/></defs></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><animate attributeName="x" to="1"/></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><foreignObject/></svg>',
      '<!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"/>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="1" height="1" fill="red"/></svg><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>',
      '<svg xmlns="http://example.com/ns" viewBox="0 0 10 10"><rect width="1" height="1"/></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 10 10"><rect width="1" height="1"/></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><g transform="translate(1 1)"><rect width="1" height="1"/></g></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="1" height="1" fill="rgb(1,2,3)"/></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect x="1" y="1" width="1" height="1" rx="1"/></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0 L1 1" style="fill:red"/></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><text>hi</text></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="1" height="1"&gt;</svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><title>&xxe;</title><rect width="1" height="1"/></svg>',
    ]
    for (const svg of bad) {
      expectCode(() => parseStaticSvg(svg, { errorPrefix: 'SVGRASTER' }), 'SVGRASTER-1003')
    }
    expectCode(() => parseStaticSvg('<svg viewBox="0 0 1 1"><script/></svg>'), 'SVGRASTER-1003')
  })

  it('enforces size, depth, node, path command and coordinate limits', () => {
    expectCode(() => parseStaticSvg('<svg viewBox="0 0 1 1">' + ' '.repeat(2 * 1024 * 1024) + '</svg>'), 'SVGRASTER-1004')
    let nested = '<rect width="1" height="1"/>'
    for (let index = 0; index < 18; index += 1) nested = `<g>${nested}</g>`
    expectCode(() => parseStaticSvg(`<svg viewBox="0 0 10 10">${nested}</svg>`), 'SVGRASTER-1004')
    const many = '<rect width="1" height="1"/>'.repeat(5001)
    expectCode(() => parseStaticSvg(`<svg viewBox="0 0 10 10">${many}</svg>`), 'SVGRASTER-1004')
    const commands = 'M0 0 ' + 'L1 1 '.repeat(100_001)
    expectCode(() => parseStaticSvg(`<svg viewBox="0 0 10 10"><path d="${commands}"/></svg>`), 'SVGRASTER-1004')
    expectCode(() => parseStaticSvg('<svg viewBox="0 0 10 10"><rect x="99999999" width="1" height="1"/></svg>'), 'SVGRASTER-1004')
    expectCode(() => parseStaticSvg('<svg viewBox="0 0 10 10"><path d="M0 0 X1 1"/></svg>'), 'SVGRASTER-1003')
    expectCode(() => parseStaticSvg('<svg viewBox="0 0 10 10"><path d="M0 0 A1 1"/></svg>'), 'SVGRASTER-1003')
  })

  it('accepts B36 integer M/L/Z paths with evenodd holes and metadata/comments stripped by canonical rebuild', () => {
    const svg = `<?xml version="1.0"?><!-- note --><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><title>ignored</title><metadata>{"x":1}</metadata><path fill="#ff0000" fill-rule="evenodd" d="M1 1 L7 1 L7 7 L1 7 Z M3 3 L5 3 L5 5 L3 5 Z"/></svg>`
    const doc = parseStaticSvg(svg)
    expect(doc.stats.metadataRemoved).toBe(2)
    expect(doc.stats.commentsRemoved).toBe(1)
    const result = rasterizeSvgToRgba(svg, { width: 8, scale: 1, background: 'transparent' })
    expect(result.width).toBe(8)
    expect(result.height).toBe(8)
    expect(pixel(result.data, 8, 2, 2)).toEqual([255, 0, 0, 255])
    expect(pixel(result.data, 8, 4, 4)).toEqual([0, 0, 0, 0])
    expect(pixel(result.data, 8, 0, 0)).toEqual([0, 0, 0, 0])
    expect(result.report).toMatchObject({ shapes: 1, nodes: 1, paths: 1, transparentPixels: 32, opaquePixels: 32 })
  })
})

describe('svg-rasterize real pixels and alpha', () => {
  it('rasterizes transparent PNG at exact pixels with viewBox aspect ratio and width*scale', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 2"><rect x="0" y="0" width="2" height="2" fill="#ff0000"/><rect x="1" y="0" width="1" height="1" fill="#0000ff" fill-opacity="0.5"/></svg>'
    const result = rasterizeSvgToPng(svg, { width: 2, scale: 2, background: 'transparent' })
    expect(result.report).toMatchObject({ width: 4, height: 2, viewBoxWidth: 4, viewBoxHeight: 2, background: 'transparent', shapes: 2 })
    expect(result.report.semantics).toBe(SVG_RASTERIZE_SEMANTICS)
    const png = decodePng(result.png)
    expect(png.width).toBe(4)
    expect(png.height).toBe(2)
    expect(pixel(png.pixels, 4, 0, 0)).toEqual([255, 0, 0, 255])
    expect(pixel(png.pixels, 4, 1, 0)).toEqual([128, 0, 128, 255])
    expect(pixel(png.pixels, 4, 1, 1)).toEqual([255, 0, 0, 255])
    expect(pixel(png.pixels, 4, 2, 0)).toEqual([0, 0, 0, 0])
    expect(pixel(png.pixels, 4, 3, 0)).toEqual([0, 0, 0, 0])
    expect(pixel(png.pixels, 4, 0, 1)).toEqual([255, 0, 0, 255])
    expect(pixel(png.pixels, 4, 2, 1)).toEqual([0, 0, 0, 0])
    expect(result.report.transparentPixels).toBe(4)
    expect(result.report.outputBytes).toBe(result.png.length)
    // PNG has no metadata chunks beyond IHDR/IDAT/IEND.
    const text = Buffer.from(result.png).toString('latin1')
    expect(text).not.toMatch(/tEXt|zTXt|iTXt|eXIf|pHYs/)
  })

  it('supports transparent background holes, solid background and partial alpha', () => {
    const ring = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 6 6"><path fill="#00ff00" fill-rule="evenodd" d="M1 1 L5 1 L5 5 L1 5 Z M2 2 L4 2 L4 4 L2 4 Z"/></svg>'
    const transparent = rasterizeSvgToRgba(ring, { width: 6, background: 'transparent' })
    expect(pixel(transparent.data, 6, 0, 0)).toEqual([0, 0, 0, 0])
    expect(pixel(transparent.data, 6, 1, 1)).toEqual([0, 255, 0, 255])
    expect(pixel(transparent.data, 6, 3, 3)).toEqual([0, 0, 0, 0])
    const solid = rasterizeSvgToRgba(ring, { width: 6, background: '#ffffff' })
    expect(pixel(solid.data, 6, 0, 0)).toEqual([255, 255, 255, 255])
    expect(pixel(solid.data, 6, 3, 3)).toEqual([255, 255, 255, 255])
    expect(pixel(solid.data, 6, 1, 1)).toEqual([0, 255, 0, 255])

    const half = rasterizeSvgToRgba('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2 2"><rect width="2" height="2" fill="#ffffff" fill-opacity="0.5"/></svg>', { width: 2 })
    expect(pixel(half.data, 2, 0, 0)).toEqual([255, 255, 255, 128])
    expect(half.report.partialPixels).toBe(4)

    const circle = rasterizeSvgToRgba('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="5" fill="#0000ff"/></svg>', { width: 16 })
    expect(pixel(circle.data, 16, 8, 8)).toEqual([0, 0, 255, 255])
    expect(pixel(circle.data, 16, 0, 0)).toEqual([0, 0, 0, 0])
    expect(circle.report.partialPixels).toBeGreaterThan(0)
  })

  it('renders strokes, curves, arcs, polygons and group opacity with real coverage', () => {
    const stroked = rasterizeSvgToRgba('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect x="1" y="1" width="6" height="6" fill="none" stroke="#ff0000" stroke-width="2"/></svg>', { width: 8 })
    expect(pixel(stroked.data, 8, 0, 0)).toEqual([255, 0, 0, 255])
    expect(pixel(stroked.data, 8, 4, 4)).toEqual([0, 0, 0, 0])
    expect(pixel(stroked.data, 8, 1, 1)).toEqual([255, 0, 0, 255])

    const shape = rasterizeSvgToRgba('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path fill="#123456" d="M2 18 C2 4 18 4 18 18 Z"/><path fill="#ff00ff" d="M2 18 A8 8 0 0 1 18 18 Z"/><polygon fill="#00aa00" points="0,0 3,0 0,3"/><ellipse cx="18" cy="2" rx="2" ry="1" fill="#0000ff"/></svg>', { width: 20 })
    expect(pixel(shape.data, 20, 10, 14).slice(3)).toEqual([255])
    expect(pixel(shape.data, 20, 0, 0)).toEqual([0, 170, 0, 255])
    expect(pixel(shape.data, 20, 18, 2)).toEqual([0, 0, 255, 255])

    const group = rasterizeSvgToRgba('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4"><g opacity="0.5"><rect x="0" y="0" width="2" height="4" fill="#ff0000"/><rect x="1" y="0" width="2" height="4" fill="#ff0000"/></g></svg>', { width: 4 })
    // Group opacity applies to the composited layer, so overlapping red is fully red at 50% alpha (not 75%).
    expect(pixel(group.data, 4, 1, 0)).toEqual([255, 0, 0, 128])
    expect(pixel(group.data, 4, 0, 0)).toEqual([255, 0, 0, 128])
  })

  it('enforces raster output limits and cancellation', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>'
    expectCode(() => rasterizeSvgToRgba(svg, { width: MAX_SVG_RASTER_EDGE, scale: 2 }), 'SVGRASTER-1004')
    expectCode(() => rasterizeSvgToRgba('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 100"><rect width="1" height="100"/></svg>', { width: 100, scale: 1 }), 'SVGRASTER-1004')
    expectCode(() => rasterizeSvgToRgba(svg, { width: 100 }, { shouldCancel: () => true }), 'SVGRASTER-9001')
    expectCode(() => rasterizeSvgToRgba('', { width: 10 }), 'SVGRASTER-1003')
  })
})
