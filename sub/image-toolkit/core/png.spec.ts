import { describe, expect, it } from 'vitest'

import { stripPngMetadata } from './png'

function chunk(type: string, data: number[]): number[] {
  const length = data.length
  return [
    (length >>> 24) & 255,
    (length >>> 16) & 255,
    (length >>> 8) & 255,
    length & 255,
    ...Array.from(type).map((char) => char.charCodeAt(0)),
    ...data,
    0,
    0,
    0,
    0,
  ]
}

function png(chunks: number[][]): Uint8Array {
  return Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...chunks.flat()])
}

function typesOf(data: Uint8Array): string[] {
  const types: string[] = []
  let offset = 8
  while (offset + 12 <= data.length) {
    const length = ((data[offset] << 24) | (data[offset + 1] << 16) | (data[offset + 2] << 8) | data[offset + 3]) >>> 0
    types.push(String.fromCharCode(data[offset + 4], data[offset + 5], data[offset + 6], data[offset + 7]))
    offset += 12 + length
  }
  return types
}

describe('stripPngMetadata', () => {
  it('keeps only essential chunks and drops EXIF/text/time/colour-metadata chunks', () => {
    const input = png([
      chunk('IHDR', [1, 2, 3]),
      chunk('sRGB', [0]),
      chunk('eXIf', [1, 2, 3, 4]),
      chunk('tEXt', [65, 0, 66]),
      chunk('iTXt', [1, 2]),
      chunk('zTXt', [3, 4]),
      chunk('tIME', [5, 6, 7]),
      chunk('iCCP', [8, 9]),
      chunk('IDAT', [10, 11, 12]),
      chunk('IEND', []),
      // A trailing payload after IEND must not survive either.
      chunk('tEXt', [65, 0, 66]),
    ])
    const output = stripPngMetadata(input)
    expect(typesOf(output)).toEqual(['IHDR', 'IDAT', 'IEND'])
    const expected = png([chunk('IHDR', [1, 2, 3]), chunk('IDAT', [10, 11, 12]), chunk('IEND', [])])
    expect(Array.from(output)).toEqual(Array.from(expected))
  })

  it('keeps PLTE and tRNS for indexed/transparent PNGs', () => {
    const output = stripPngMetadata(
      png([chunk('IHDR', [1]), chunk('PLTE', [1, 2, 3]), chunk('tRNS', [0]), chunk('IDAT', [4]), chunk('IEND', [])]),
    )
    expect(typesOf(output)).toEqual(['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND'])
  })

  it('rejects malformed, truncated and incomplete PNG data', () => {
    expect(() => stripPngMetadata(Uint8Array.from([1, 2, 3]))).toThrow('not a PNG')
    expect(() => stripPngMetadata(png([chunk('IHDR', [1]), chunk('IDAT', [2])]).subarray(0, 20))).toThrow()
    expect(() => stripPngMetadata(png([chunk('IHDR', [1]), chunk('IDAT', [2])]))).toThrow('incomplete PNG')
    expect(() => stripPngMetadata(png([chunk('IHDR', [1]), chunk('IEND', [])]))).toThrow('incomplete PNG')
  })
})
