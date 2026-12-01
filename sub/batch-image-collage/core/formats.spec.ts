import { describe, expect, it } from 'vitest'

import {
  FORMAT_CAPABILITIES,
  classifyFile,
  detectFormat,
  extensionMatches,
  formatsByLevel,
  isDecodable,
  usesFirstFrameOnly,
  type InputFormat,
} from './formats'

function bytes(...values: number[]): Uint8Array {
  return new Uint8Array(values)
}

function asciiBytes(text: string): Uint8Array {
  return new Uint8Array([...text].map((char) => char.charCodeAt(0)))
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const output = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    output.set(part, offset)
    offset += part.length
  }
  return output
}

const PNG_SIGNATURE = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)

/** Builds a minimal PNG chunk: length, type, data, CRC. */
function pngChunk(type: string, dataLength = 0): Uint8Array {
  const chunk = new Uint8Array(12 + dataLength)
  chunk.set([(dataLength >> 24) & 0xff, (dataLength >> 16) & 0xff, (dataLength >> 8) & 0xff, dataLength & 0xff], 0)
  chunk.set(asciiBytes(type), 4)
  return chunk
}

describe('detectFormat', () => {
  it('detects the formats we support by signature, not by name', () => {
    expect(detectFormat(concat(PNG_SIGNATURE, pngChunk('IDAT'), pngChunk('IEND')))).toBe('png')
    expect(detectFormat(concat(bytes(0xff, 0xd8, 0xff, 0xe0), new Uint8Array(16)))).toBe('jpeg')
    expect(detectFormat(asciiBytes('GIF89a....'))).toBe('gif')
    expect(detectFormat(concat(asciiBytes('RIFF'), bytes(0, 0, 0, 0), asciiBytes('WEBPVP8 ')))).toBe('webp')
    expect(detectFormat(concat(asciiBytes('BM'), new Uint8Array(10)))).toBe('bmp')
    expect(detectFormat(concat(asciiBytes('8BPS'), new Uint8Array(10)))).toBe('psd')
    expect(detectFormat(concat(bytes(0x49, 0x49, 0x2a, 0x00), new Uint8Array(8)))).toBe('tiff')
  })

  it('distinguishes APNG from PNG by the acTL chunk before IDAT', () => {
    const apng = concat(PNG_SIGNATURE, pngChunk('acTL', 8), pngChunk('IDAT'), pngChunk('IEND'))
    expect(detectFormat(apng)).toBe('apng')

    const plain = concat(PNG_SIGNATURE, pngChunk('IHDR', 13), pngChunk('IDAT'), pngChunk('IEND'))
    expect(detectFormat(plain)).toBe('png')
  })

  it('does not treat acTL after IDAT as APNG', () => {
    const late = concat(PNG_SIGNATURE, pngChunk('IDAT'), pngChunk('acTL', 8), pngChunk('IEND'))
    expect(detectFormat(late)).toBe('png')
  })

  it('detects AVIF and HEIC via the ftyp brand', () => {
    const box = (brand: string) =>
      concat(bytes(0, 0, 0, 0x20), asciiBytes('ftyp'), asciiBytes(brand), new Uint8Array(8))
    expect(detectFormat(box('avif'))).toBe('avif')
    expect(detectFormat(box('avis'))).toBe('avif')
    expect(detectFormat(box('heic'))).toBe('heic')
    expect(detectFormat(box('mif1'))).toBe('heic')
    expect(detectFormat(box('mp42'))).toBe('unknown')
  })

  it('detects SVG by its text head', () => {
    expect(detectFormat(asciiBytes('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBe('svg')
    expect(detectFormat(asciiBytes('<?xml version="1.0"?><svg></svg>'))).toBe('svg')
    expect(detectFormat(asciiBytes('   <svg></svg>'))).toBe('svg')
    expect(detectFormat(asciiBytes('<html><body>no</body></html>'))).toBe('unknown')
  })

  it('returns unknown for empty, text and truncated input', () => {
    expect(detectFormat(new Uint8Array())).toBe('unknown')
    expect(detectFormat(asciiBytes('hello world'))).toBe('unknown')
    expect(detectFormat(bytes(0x89, 0x50))).toBe('unknown')
  })

  it('never throws on random bytes', () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const random = new Uint8Array(32).map((_, index) => (seed * 31 + index * 7) % 256)
      expect(() => detectFormat(random)).not.toThrow()
    }
  })
})

describe('support levels', () => {
  it('assigns the documented level to each format', () => {
    const expected: Record<InputFormat, 'L0' | 'L1' | 'L2' | 'L3'> = {
      png: 'L0',
      jpeg: 'L0',
      webp: 'L0',
      gif: 'L1',
      apng: 'L1',
      svg: 'L1',
      avif: 'L1',
      bmp: 'L1',
      heic: 'L2',
      tiff: 'L2',
      psd: 'L2',
      unknown: 'L3',
    }
    for (const [format, level] of Object.entries(expected)) {
      expect(FORMAT_CAPABILITIES[format as InputFormat].level, format).toBe(level)
    }
  })

  it('only decodes L0 and L1', () => {
    expect(isDecodable('png')).toBe(true)
    expect(isDecodable('svg')).toBe(true)
    expect(isDecodable('heic')).toBe(false)
    expect(isDecodable('tiff')).toBe(false)
    expect(isDecodable('unknown')).toBe(false)
  })

  it('flags animated inputs as first-frame-only in P0', () => {
    expect(usesFirstFrameOnly('gif')).toBe(true)
    expect(usesFirstFrameOnly('apng')).toBe(true)
    expect(usesFirstFrameOnly('avif')).toBe(true)
    expect(usesFirstFrameOnly('png')).toBe(false)
    expect(usesFirstFrameOnly('jpeg')).toBe(false)
  })

  it('groups formats by level for the capability list', () => {
    expect(formatsByLevel('L0').map((c) => c.format).sort()).toEqual(['jpeg', 'png', 'webp'])
    expect(formatsByLevel('L2').map((c) => c.format).sort()).toEqual(['heic', 'psd', 'tiff'])
    expect(formatsByLevel('L3')).toHaveLength(1)
  })
})

describe('classifyFile', () => {
  it('trusts bytes over a lying extension', () => {
    const result = classifyFile({ name: 'photo.jpg', mimeType: 'image/jpeg', head: PNG_SIGNATURE })
    expect(result.format).toBe('png')
    expect(result.level).toBe('L0')
    expect(result.mismatch).toBe(true)
  })

  it('accepts a matching MIME without flagging a mismatch', () => {
    const result = classifyFile({ name: 'photo.png', mimeType: 'image/png', head: PNG_SIGNATURE })
    expect(result.mismatch).toBe(false)
  })

  it('treats an empty MIME as a non-mismatch', () => {
    const result = classifyFile({ name: 'photo.png', head: PNG_SIGNATURE })
    expect(result.mismatch).toBe(false)
    const emptyMime = classifyFile({ name: 'photo.png', mimeType: '', head: PNG_SIGNATURE })
    expect(emptyMime.mismatch).toBe(false)
  })

  it('reports unsupported formats with a reason instead of throwing', () => {
    const heic = classifyFile({
      name: 'IMG_0001.heic',
      mimeType: 'image/heic',
      head: concat(bytes(0, 0, 0, 0x20), asciiBytes('ftyp'), asciiBytes('heic'), new Uint8Array(8)),
    })
    expect(heic.level).toBe('L2')
    expect(heic.reason).toBe('unsupported-format')

    const junk = classifyFile({ name: 'notes.txt', head: asciiBytes('just text') })
    expect(junk.level).toBe('L3')
    expect(junk.reason).toBe('not-an-image')
  })
})

describe('extensionMatches', () => {
  it('matches documented extensions case-insensitively', () => {
    expect(extensionMatches('a.PNG', 'png')).toBe(true)
    expect(extensionMatches('a.jpeg', 'jpeg')).toBe(true)
    expect(extensionMatches('a.apng', 'apng')).toBe(true)
    expect(extensionMatches('a.heif', 'heic')).toBe(true)
  })

  it('rejects mismatched or missing extensions', () => {
    expect(extensionMatches('a.png', 'jpeg')).toBe(false)
    expect(extensionMatches('noext', 'png')).toBe(false)
  })
})
