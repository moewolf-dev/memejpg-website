import { describe, expect, it } from 'vitest'

import { apngChunkTypes, assembleApng, crc32, parsePng } from './apng'

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

function chunk(type: string, data: number[]): Uint8Array {
  const out = new Uint8Array(12 + data.length)
  const view = new DataView(out.buffer)
  view.setUint32(0, data.length)
  for (let index = 0; index < 4; index += 1) out[4 + index] = type.charCodeAt(index)
  out.set(data, 8)
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)))
  return out
}

/** Minimal but structurally valid PNG, which is all the assembler reads. */
function png(width = 4, height = 4, pixel = 0xff): Uint8Array {
  const ihdr = new Uint8Array(13)
  const ihdrView = new DataView(ihdr.buffer)
  ihdrView.setUint32(0, width)
  ihdrView.setUint32(4, height)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // colour type: RGBA
  const parts = [Uint8Array.from(SIGNATURE), chunk('IHDR', [...ihdr]), chunk('IDAT', [pixel, pixel, pixel]), chunk('IEND', [])]
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

describe('apng assembler (H-01)', () => {
  it('reads IHDR and IDAT from a PNG', () => {
    const parsed = parsePng(png(8, 6))
    expect(parsed.ihdr).toHaveLength(13)
    expect(parsed.idat).toHaveLength(1)
  })

  it('rejects bytes that are not a PNG', () => {
    expect(() => parsePng(new Uint8Array([1, 2, 3]))).toThrow(/not a PNG/)
  })

  it('writes the APNG chunk order', () => {
    const bytes = assembleApng([png(), png(4, 4, 0x11), png(4, 4, 0x22)], {
      width: 4,
      height: 4,
      loop: 0,
      delayMs: 100,
    })
    expect([...bytes.subarray(0, 8)]).toEqual(SIGNATURE)
    expect(apngChunkTypes(bytes)).toEqual(['IHDR', 'acTL', 'fcTL', 'IDAT', 'fcTL', 'fdAT', 'fcTL', 'fdAT', 'IEND'])
  })

  it('records the frame count and loop count in acTL', () => {
    for (const loop of [0, 1, 5]) {
      const bytes = assembleApng([png(), png()], { width: 4, height: 4, loop, delayMs: 100 })
      const view = new DataView(bytes.buffer)
      // signature 8 + IHDR (12 + 13) = 33 → acTL length, type, then payload.
      const offset = 8 + 12 + 13
      expect(String.fromCharCode(...bytes.subarray(offset + 4, offset + 8))).toBe('acTL')
      expect(view.getUint32(offset + 8)).toBe(2)
      expect(view.getUint32(offset + 12)).toBe(loop)
    }
  })

  it('keeps fcTL/fdAT sequence numbers strictly increasing', () => {
    const bytes = assembleApng([png(), png(4, 4, 1), png(4, 4, 2)], { width: 4, height: 4, loop: 0, delayMs: 100 })
    const view = new DataView(bytes.buffer)
    const sequences: number[] = []
    let offset = 8
    while (offset + 8 <= bytes.length) {
      const length = view.getUint32(offset)
      const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8))
      if (type === 'fcTL' || type === 'fdAT') sequences.push(view.getUint32(offset + 8))
      if (type === 'IEND') break
      offset += 12 + length
    }
    expect(sequences.length).toBeGreaterThan(3)
    for (let index = 1; index < sequences.length; index += 1) {
      expect(sequences[index]).toBeGreaterThan(sequences[index - 1])
    }
  })

  it('expresses the frame delay as milliseconds over 1000', () => {
    const bytes = assembleApng([png()], { width: 4, height: 4, loop: 0, delayMs: 250 })
    const view = new DataView(bytes.buffer)
    const offset = 8 + 12 + 13 + (12 + 8) // signature + IHDR + acTL
    expect(String.fromCharCode(...bytes.subarray(offset + 4, offset + 8))).toBe('fcTL')
    expect(view.getUint16(offset + 8 + 20)).toBe(250)
    expect(view.getUint16(offset + 8 + 22)).toBe(1000)
  })

  it('writes valid CRCs on every chunk', () => {
    const bytes = assembleApng([png(), png(4, 4, 9)], { width: 4, height: 4, loop: 2, delayMs: 100 })
    const view = new DataView(bytes.buffer)
    let offset = 8
    while (offset + 8 <= bytes.length) {
      const length = view.getUint32(offset)
      const expected = view.getUint32(offset + 8 + length)
      expect(crc32(bytes.subarray(offset + 4, offset + 8 + length))).toBe(expected)
      if (String.fromCharCode(...bytes.subarray(offset + 4, offset + 8)) === 'IEND') break
      offset += 12 + length
    }
  })

  it('rejects an empty frame list', () => {
    expect(() => assembleApng([], { width: 4, height: 4, loop: 0, delayMs: 100 })).toThrow(/no frames/)
  })
})
