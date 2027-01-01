import { inflateSync } from 'node:zlib'

import { describe, expect, it } from 'vitest'

import {
  DEFAULT_PIXEL_GRID_CONFIG,
  GRID_RULER_PX,
  normalizePixelGridConfig,
  PIXEL_GRID_SEMANTICS,
  renderPixelGrid,
} from './pixel-grid'

interface DecodedRgbaPng { width: number; height: number; colorType: number; bitDepth: number; pixels: Uint8ClampedArray; chunks: string[] }

function decodePng(bytes: Uint8Array): DecodedRgbaPng {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let offset = 8
  let width = 0
  let height = 0
  let colorType = 0
  let bitDepth = 0
  const idat: Buffer[] = []
  const chunks: string[] = []
  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset)
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8))
    const data = Buffer.from(bytes.subarray(offset + 8, offset + 8 + length))
    chunks.push(type)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      bitDepth = data[8]
      colorType = data[9]
    } else if (type === 'IDAT') idat.push(data)
    offset += 12 + length
  }
  const raw = inflateSync(Buffer.concat(idat))
  const stride = width * 4
  const pixels = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    expect(raw[y * (stride + 1)]).toBe(0)
    pixels.set(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), y * stride)
  }
  return { width, height, colorType, bitDepth, pixels, chunks }
}

function pixelAt(image: DecodedRgbaPng, x: number, y: number): number[] {
  const at = (y * image.width + x) * 4
  return Array.from(image.pixels.subarray(at, at + 4))
}

describe('pixel-grid core', () => {
  it('renders scaled aligned cells, checkerboard alpha compositing, ruler labels and grid lines as RGBA PNG', () => {
    const source = new Uint8ClampedArray([
      255, 0, 0, 255, 0, 255, 0, 128,
      255, 0, 255, 0, 0, 0, 255, 255,
    ])
    const result = renderPixelGrid(source, 2, 2, { scale: 4, labelEvery: 1 })
    expect(result).toMatchObject({
      sourceWidth: 2, sourceHeight: 2, scale: 4, labelEvery: 1, rulerPx: GRID_RULER_PX,
      outputWidth: GRID_RULER_PX + 8, outputHeight: GRID_RULER_PX + 8,
      sourcePixels: 4, transparentSourcePixels: 1,
    })
    expect(result.semantics).toBe(PIXEL_GRID_SEMANTICS)
    const png = decodePng(result.bytes)
    expect(png.width).toBe(36)
    expect(png.height).toBe(36)
    expect(png.bitDepth).toBe(8)
    expect(png.colorType).toBe(6)
    expect(png.chunks).toEqual(['IHDR', 'IDAT', 'IEND'])
    for (let i = 3; i < png.pixels.length; i += 4) expect(png.pixels[i]).toBe(255)
    expect(pixelAt(png, 30, 30)).toEqual([255, 0, 0, 255])
    // (1,0) alpha 128 over odd checker cell white -> round(127.5) red/blue, green 255.
    expect(pixelAt(png, 34, 30)).toEqual([127, 255, 127, 255])
    // (0,1) alpha 0 clears hidden magenta, odd checker cell white.
    expect(pixelAt(png, 30, 34)).toEqual([255, 255, 255, 255])
    expect(pixelAt(png, 34, 34)).toEqual([0, 0, 255, 255])
    // Major cell boundary grid lines and ruler label glyph pixels.
    expect(pixelAt(png, GRID_RULER_PX, GRID_RULER_PX)).toEqual([59, 91, 219, 255])
    expect(pixelAt(png, 29, 3)).toEqual([17, 24, 39, 255])
    expect(pixelAt(png, 2, 29)).toEqual([17, 24, 39, 255])
    expect(pixelAt(png, 0, 0)).toEqual([247, 248, 250, 255])
  })

  it('uses labelEvery for major grid lines and validates config/limits/cancel', () => {
    const source = new Uint8ClampedArray(4 * 4 * 4).fill(200)
    const result = renderPixelGrid(source, 4, 4, { scale: 4, labelEvery: 2 })
    const png = decodePng(result.bytes)
    // x=1 boundary is minor (#bec6d4), x=2 boundary is major.
    expect(pixelAt(png, GRID_RULER_PX + 4, GRID_RULER_PX + 2)).toEqual([190, 198, 212, 255])
    expect(pixelAt(png, GRID_RULER_PX + 8, GRID_RULER_PX + 2)).toEqual([59, 91, 219, 255])
    expect(normalizePixelGridConfig({ scale: 1, labelEvery: 0 })).toEqual({
      config: { ...DEFAULT_PIXEL_GRID_CONFIG },
      warnings: [
        { field: 'scale', reason: 'expected-integer-4-64' },
        { field: 'labelEvery', reason: 'expected-integer-1-16' },
      ],
    })
    expect(() => renderPixelGrid(source, 4, 4, { scale: 1 })).toThrowError(/scale/)
    expect(() => renderPixelGrid(source, 0, 4, {})).toThrowError(/invalid dimensions/)
    const edge = new Uint8ClampedArray(1024 * 4 * 4)
    expect(() => renderPixelGrid(edge, 1024, 1, { scale: 4 })).toThrowError(/output edge/)
    const huge = new Uint8ClampedArray(500 * 500 * 4)
    expect(() => renderPixelGrid(huge, 500, 500, { scale: 4 })).toThrowError(/output pixel/)
    expect(() => renderPixelGrid(source, 4, 4, {}, { shouldCancel: () => true })).toThrowError(/cancelled/)
  })
})
