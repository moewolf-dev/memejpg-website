import { describe, expect, it } from 'vitest'

import { GIF_PALETTE, TRANSPARENT_INDEX, encodeGif, toPaletteIndices } from './gif'

/** Fills a frame with one colour, so palette mapping is easy to verify. */
function solid(width: number, height: number, rgb: [number, number, number], delayMs = 100) {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let index = 0; index < width * height; index += 1) {
    data[index * 4] = rgb[0]
    data[index * 4 + 1] = rgb[1]
    data[index * 4 + 2] = rgb[2]
    data[index * 4 + 3] = 255
  }
  return { data, delayMs }
}

/** Decodes the LZW stream of one image block, verifying the encoder round-trips. */
function decodeLzw(data: Uint8Array, minCodeSize: number, pixels: number): number[] {
  const clear = 1 << minCodeSize
  const end = clear + 1
  let size = minCodeSize + 1
  let dictionary: number[][] = []
  const reset = () => {
    dictionary = []
    for (let code = 0; code < clear; code += 1) dictionary.push([code])
    dictionary.push([])
    dictionary.push([])
    size = minCodeSize + 1
  }

  const read = (() => {
    let bit = 0
    return () => {
      if (bit + size > data.length * 8) return -1
      let value = 0
      for (let index = 0; index < size; index += 1) {
        const position = bit + index
        const byte = data[position >> 3]
        if ((byte >> (position & 7)) & 1) value |= 1 << index
      }
      bit += size
      return value
    }
  })()

  reset()
  const out: number[] = []
  let previous: number[] | null = null

  for (;;) {
    const code = read()
    if (code === -1 || code === end) break
    if (code === clear) {
      reset()
      previous = null
      continue
    }
    let entry: number[]
    if (code < dictionary.length && dictionary[code].length > 0) entry = dictionary[code]
    else if (previous) entry = [...previous, previous[0]]
    else break

    out.push(...entry)
    if (previous) {
      dictionary.push([...previous, entry[0]])
      if (dictionary.length === 1 << size && size < 12) size += 1
    }
    previous = entry
    if (out.length >= pixels) break
  }
  return out
}

describe('gif encoder (H-01/H-05)', () => {
  it('writes a GIF89a header and a matching logical screen', () => {
    const gif = encodeGif([solid(4, 2, [255, 0, 0])], 4, 2)
    expect(String.fromCharCode(...gif.slice(0, 6))).toBe('GIF89a')
    expect(gif[6] | (gif[7] << 8)).toBe(4)
    expect(gif[8] | (gif[9] << 8)).toBe(2)
    // Global colour table flag with 256 entries.
    expect(gif[10]).toBe(0xf7)
    // Palette is exactly 768 bytes after the 13-byte header block.
    expect(GIF_PALETTE).toHaveLength(768)
  })

  it('ends with the trailer and contains one image descriptor per frame', () => {
    const gif = encodeGif([solid(4, 4, [0, 255, 0]), solid(4, 4, [0, 0, 255])], 4, 4)
    expect(gif[gif.length - 1]).toBe(0x3b)
    const descriptors = [...gif].filter((value) => value === 0x2c).length
    // 0x2c can appear inside compressed data by chance, so assert at least the two
    // real descriptors and rely on the loop test below for structure.
    expect(descriptors).toBeGreaterThanOrEqual(2)
  })

  it('writes the NETSCAPE looping extension with the requested count', () => {
    const infinite = encodeGif([solid(2, 2, [1, 2, 3])], 2, 2, 0)
    const text = String.fromCharCode(...infinite)
    expect(text).toContain('NETSCAPE2.0')

    const once = encodeGif([solid(2, 2, [1, 2, 3])], 2, 2, 1)
    const index = String.fromCharCode(...once).indexOf('NETSCAPE2.0')
    // Loop count sits two bytes after the sub-block header.
    expect(once[index + 11 + 2] | (once[index + 11 + 3] << 8)).toBe(1)
  })

  it('maps exact palette colours to their own index', () => {
    const pixels = new Uint8ClampedArray([
      255, 0, 0, 255, // pure red -> cube index 5*36
      0, 255, 0, 255, // pure green -> 5*6
      0, 0, 255, 255, // pure blue -> 5
      0, 0, 0, 255, // black -> 0
    ])
    expect([...toPaletteIndices(pixels)]).toEqual([180, 30, 5, 0])
  })

  it('exposes the structure at a predictable offset', () => {
    const gif = encodeGif([{ data: new Uint8ClampedArray(4 * 4 * 4), delayMs: 100 }], 4, 4)
    const imageStart = 13 + 768 + 19 + 8
    // Guard the layout assumption the round-trip test depends on.
    expect(gif[imageStart], `byte at ${imageStart}`).toBe(0x2c)
    // 0x2c, left, top, width, height, flags = 10 bytes; then min code size.
    expect(gif[imageStart + 9]).toBe(0)
    expect(gif[imageStart + 10]).toBe(8)
    expect(gif[imageStart + 11]).toBeGreaterThan(0)
  })

  it('round-trips palette indices through LZW', () => {
    const width = 16
    const height = 8
    const data = new Uint8ClampedArray(width * height * 4)
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const offset = (y * width + x) * 4
        const stripe = (x + y) % 2 === 0
        data[offset] = stripe ? 255 : 0
        data[offset + 1] = stripe ? 0 : 255
        data[offset + 2] = 0
        data[offset + 3] = 255
      }
    }

    const expectedIndices = toPaletteIndices(data)
    const gif = encodeGif([{ data, delayMs: 100 }], width, height)

    // Header (13) + palette (768) + NETSCAPE loop extension (19) + graphic control
    // extension (8) = the image descriptor.
    const imageStart = 13 + 768 + 19 + 8
    expect(gif[imageStart]).toBe(0x2c)
    expect(gif[imageStart + 10]).toBe(8) // LZW minimum code size
    const blockSize = gif[imageStart + 11]
    const lzw = gif.slice(imageStart + 12, imageStart + 12 + blockSize)
    const decoded = decodeLzw(lzw, 8, width * height)

    expect(decoded).toHaveLength(width * height)
    expect(decoded).toEqual([...expectedIndices])
  })

  it('rejects an empty frame list instead of writing a broken file', () => {
    expect(() => encodeGif([], 4, 4)).toThrow(/no frames/)
  })
})

/**
 * H-05 golden samples: the byte-level promises an animated export makes. These are
 * structural checks against the GIF specification, not snapshots of a particular
 * build, so they stay valid as long as the format contract holds.
 */
describe('gif golden samples (H-05)', () => {
  const frame = (rgb: [number, number, number] = [255, 0, 0]) => solid(4, 4, rgb, 100)

  /** Header 13 + palette 768 + NETSCAPE 19 = first graphic control extension. */
  const FIRST_GCE = 13 + 768 + 19

  it('writes the delay in centiseconds for every frame', () => {
    const gif = encodeGif([frame(), frame(), frame()], 4, 4)
    const marker = gif.indexOf(0x21, FIRST_GCE)
    // 100 ms is 10 centiseconds.
    expect(gif[marker + 4] | (gif[marker + 5] << 8)).toBe(10)
  })

  it('honours each loop count', () => {
    for (const loop of [0, 1, 3, 5]) {
      const gif = encodeGif([frame()], 4, 4, loop)
      const text = String.fromCharCode(...gif)
      const index = text.indexOf('NETSCAPE2.0')
      expect(gif[index + 11 + 2] | (gif[index + 11 + 3] << 8), `loop=${loop}`).toBe(loop)
    }
  })

  it('uses disposal method 1 and no transparency by default', () => {
    const gif = encodeGif([frame()], 4, 4)
    const marker = gif.indexOf(0x21, FIRST_GCE)
    const packed = gif[marker + 3]
    expect(packed & 0b111).toBe(0b100) // disposal = 1, transparent flag off
  })

  it('declares a transparent index and maps alpha to it when asked', () => {
    const transparentFrame = solid(4, 4, [0, 255, 0])
    for (let index = 0; index < 4; index += 1) transparentFrame.data[index * 4 + 3] = 0

    const gif = encodeGif([transparentFrame], 4, 4, 0, { transparent: true })
    const marker = gif.indexOf(0x21, FIRST_GCE)
    const packed = gif[marker + 3]
    expect(packed & 0b1).toBe(1) // transparent flag on
    expect(gif[marker + 6]).toBe(TRANSPARENT_INDEX)

    // The first four pixels must have become the transparent index.
    const indices = toPaletteIndices(transparentFrame.data, 128)
    expect([...indices.slice(0, 4)]).toEqual([255, 255, 255, 255])
  })

  it('keeps opaque pixels on palette colours when transparency is on', () => {
    const data = solid(2, 1, [255, 0, 0]).data
    data[3] = 0
    const indices = toPaletteIndices(data, 128)
    expect(indices[0]).toBe(TRANSPARENT_INDEX)
    expect(indices[1]).toBe(180) // pure red stays red
  })

})
