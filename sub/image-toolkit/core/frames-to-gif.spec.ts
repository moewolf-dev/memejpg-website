import { describe, expect, it } from 'vitest'

import { parseGif } from './gif'
import {
  DEFAULT_FRAMES_TO_GIF_CONFIG,
  encodeAnimatedGif,
  encodeGifLzwCodeBits,
  FRAMES_TO_GIF_SEMANTICS,
  normalizeFramesToGifConfig,
} from './frames-to-gif'


interface StrictLzwCode {
  code: number
  width: number
  bitOffset: number
}

interface StrictLzwTrace {
  codes: StrictLzwCode[]
  eoi: { code: number; width: number; bitOffset: number; bitEnd: number }
  eoiWidth: number
  widenedForEoi: boolean
  maxWidth: number
  paddingBits: number
}

/** Independent strict LSB-first LZW reader: checks bounds, code widths and EOI padding. */
function strictReadLzw(data: Uint8Array, minCodeSize: number): StrictLzwTrace {
  const clear = 1 << minCodeSize
  const eoi = clear + 1
  let codeSize = minCodeSize + 1
  let nextCode = clear + 2
  let oldCode = -1
  let bitOffset = 0
  let maxWidth = codeSize
  const totalBits = data.length * 8
  const codes: StrictLzwCode[] = []
  const readCode = (width: number): number => {
    if (bitOffset + width > totalBits) {
      throw new Error(`truncated LZW at bit ${bitOffset}: need ${width} bits, only ${totalBits - bitOffset} available`)
    }
    let value = 0
    for (let bit = 0; bit < width; bit += 1) {
      const at = bitOffset + bit
      const valueBit = (data[at >> 3] >> (at & 7)) & 1
      value |= valueBit << bit
    }
    bitOffset += width
    return value
  }
  for (;;) {
    const start = bitOffset
    const code = readCode(codeSize)
    codes.push({ code, width: codeSize, bitOffset: start })
    maxWidth = Math.max(maxWidth, codeSize)
    if (code === clear) {
      codeSize = minCodeSize + 1
      nextCode = clear + 2
      oldCode = -1
      continue
    }
    if (code === eoi) {
      const paddingBits = totalBits - bitOffset
      if (paddingBits >= 8) throw new Error(`EOI left ${paddingBits} padding bits (expected < 8)`)
      for (let at = bitOffset; at < totalBits; at += 1) {
        if (((data[at >> 3] >> (at & 7)) & 1) !== 0) throw new Error('non-zero padding bit after EOI')
      }
      const previous = codes[codes.length - 2]
      return {
        codes,
        eoi: { code, width: codeSize, bitOffset: start, bitEnd: bitOffset },
        eoiWidth: codeSize,
        widenedForEoi: Boolean(previous && previous.code !== clear && codeSize > previous.width),
        maxWidth,
        paddingBits,
      }
    }
    if (code > nextCode || (code === nextCode && oldCode === -1)) {
      throw new Error(`invalid LZW code ${code} at bit ${start} (nextCode ${nextCode}, width ${codeSize})`)
    }
    if (oldCode >= 0 && nextCode < 4096) {
      nextCode += 1
      if (nextCode === 1 << codeSize && codeSize < 12) codeSize += 1
    }
    oldCode = code
  }
}

function readSubBlocks(bytes: Uint8Array, start: number): { data: Uint8Array; next: number } {
  const parts: Uint8Array[] = []
  let offset = start
  let total = 0
  for (;;) {
    if (offset >= bytes.length) throw new Error('truncated GIF sub-blocks')
    const length = bytes[offset]
    offset += 1
    if (length === 0) break
    if (offset + length > bytes.length) throw new Error('truncated GIF sub-block payload')
    parts.push(bytes.subarray(offset, offset + length))
    total += length
    offset += length
  }
  const data = new Uint8Array(total)
  let cursor = 0
  for (const part of parts) {
    data.set(part, cursor)
    cursor += part.length
  }
  return { data, next: offset }
}

/** Extract minCodeSize + raw LZW payload for the requested frame directly from GIF bytes. */
function extractFrameLzw(gif: Uint8Array, frameIndex = 0): { minCodeSize: number; data: Uint8Array } {
  if (String.fromCharCode(...gif.subarray(0, 6)) !== 'GIF89a') throw new Error('expected GIF89a')
  const packed = gif[10]
  let offset = 13
  if (packed & 0x80) offset += 3 * (1 << ((packed & 0x07) + 1))
  let remaining = frameIndex
  while (offset < gif.length) {
    const block = gif[offset]
    offset += 1
    if (block === 0x3b) break
    if (block === 0x21) {
      offset += 1 // extension label; its data are sub-blocks starting at offset
      offset = readSubBlocks(gif, offset).next
      continue
    }
    if (block !== 0x2c) throw new Error(`unexpected GIF block 0x${block.toString(16)} at ${offset - 1}`)
    if (offset + 9 > gif.length) throw new Error('truncated GIF image descriptor')
    const imageFlags = gif[offset + 8]
    offset += 9
    if (imageFlags & 0x80) offset += 3 * (1 << ((imageFlags & 0x07) + 1))
    const minCodeSize = gif[offset]
    offset += 1
    const lzw = readSubBlocks(gif, offset)
    if (remaining === 0) return { minCodeSize, data: lzw.data }
    remaining -= 1
    offset = lzw.next
  }
  throw new Error(`GIF frame ${frameIndex} not found`)
}

function lcgIndices(seed: number, count: number): Uint8Array {
  let state = seed >>> 0
  const out = new Uint8Array(count)
  for (let index = 0; index < count; index += 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    out[index] = (state >>> 24) & 3
  }
  return out
}

function rgbaFrame(indices: number[]): { data: Uint8ClampedArray; width: number; height: number } {
  const data = new Uint8ClampedArray(indices.length * 4)
  indices.forEach((value, index) => data.set([value * 80, 0, 0, 255], index * 4))
  return { data, width: indices.length, height: 1 }
}

describe('frames-to-gif core', () => {
  it('encodes ordered equal-size frames into a real GIF89a with delays, loop, local palettes and no ghosting', () => {
    const frame1 = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255])
    const frame2 = new Uint8ClampedArray([0, 255, 0, 255, 255, 255, 255, 255])
    const result = encodeAnimatedGif(
      [{ data: frame1, width: 2, height: 1 }, { data: frame2, width: 2, height: 1 }],
      { delayMs: 100, loop: 0, transparent: false, background: '#ffffff' },
    )
    expect(Buffer.from(result.bytes.subarray(0, 6)).toString('ascii')).toBe('GIF89a')
    expect(result).toMatchObject({ width: 2, height: 1, frames: 2, delayMs: 100, loop: 0, transparent: false, background: '#ffffff' })
    expect(result.semantics).toBe(FRAMES_TO_GIF_SEMANTICS)
    const parsed = parseGif(result.bytes)
    expect(parsed.width).toBe(2)
    expect(parsed.height).toBe(1)
    expect(parsed.loop).toBe(0)
    expect(parsed.frames).toHaveLength(2)
    expect(parsed.frames.map((frame) => frame.delayMs)).toEqual([100, 100])
    expect(Array.from(parsed.frames[0].data)).toEqual([255, 0, 0, 255, 0, 0, 255, 255])
    expect(Array.from(parsed.frames[1].data)).toEqual([0, 255, 0, 255, 255, 255, 255, 255])
    expect(result.framePaletteEntries.every((count) => count >= 1 && count <= 256)).toBe(true)
  })

  it('supports transparent frames without ghosting, explicit background composite and nearest-10ms delay/loop', () => {
    const transparentResult = encodeAnimatedGif(
      [
        { data: new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 0]), width: 2, height: 1 },
        { data: new Uint8ClampedArray([0, 0, 255, 0, 0, 0, 255, 255]), width: 2, height: 1 },
      ],
      { delayMs: 25, loop: 3, transparent: true, background: '#ffffff' },
    )
    expect(transparentResult.delayMs).toBe(30)
    expect(transparentResult.requestedDelayMs).toBe(25)
    const parsed = parseGif(transparentResult.bytes)
    expect(parsed.loop).toBe(3)
    expect(parsed.frames).toHaveLength(2)
    expect(parsed.frames.map((frame) => frame.delayMs)).toEqual([30, 30])
    expect(Array.from(parsed.frames[0].data)).toEqual([255, 0, 0, 255, 0, 0, 0, 0])
    expect(Array.from(parsed.frames[1].data)).toEqual([0, 0, 0, 0, 0, 0, 255, 255])

    const flat = encodeAnimatedGif(
      [
        { data: new Uint8ClampedArray([255, 0, 0, 128, 0, 0, 0, 0]), width: 2, height: 1 },
        { data: new Uint8ClampedArray([0, 0, 0, 0, 255, 255, 255, 255]), width: 2, height: 1 },
      ],
      { delayMs: 50, loop: 7, transparent: false, background: '#000000' },
    )
    const flatParsed = parseGif(flat.bytes)
    expect(flatParsed.frames).toHaveLength(2)
    expect(Array.from(flatParsed.frames[0].data)).toEqual([128, 0, 0, 255, 0, 0, 0, 255])
    expect(Array.from(flatParsed.frames[1].data)).toEqual([0, 0, 0, 255, 255, 255, 255, 255])
  })

  it('validates config, equal dimensions, limits and cancellation', () => {
    expect(normalizeFramesToGifConfig({ delayMs: 0, loop: -1, transparent: 'x', background: 'red' })).toEqual({
      config: { ...DEFAULT_FRAMES_TO_GIF_CONFIG },
      warnings: [
        { field: 'delayMs', reason: 'expected-integer-10-10000' },
        { field: 'loop', reason: 'expected-integer-0-65535' },
        { field: 'transparent', reason: 'expected-boolean' },
        { field: 'background', reason: 'expected-hex-rrggbb' },
      ],
    })
    const frame = { data: new Uint8ClampedArray(4 * 4), width: 2, height: 2 }
    expect(() => encodeAnimatedGif([frame], {})).toThrowError(/at least 2/)
    expect(() => encodeAnimatedGif([frame, { ...frame, width: 1 }], {})).toThrowError(/equal dimensions/)
    expect(() => encodeAnimatedGif([frame, frame], { delayMs: 5 })).toThrowError(/delayMs/)
    expect(() => encodeAnimatedGif(Array.from({ length: 61 }, () => frame), {})).toThrowError(/at most 60/)
    const wide = { data: new Uint8ClampedArray(2049 * 4), width: 2049, height: 1 }
    expect(() => encodeAnimatedGif([wide, wide], {})).toThrowError(/dimension limit/)
    expect(() => encodeAnimatedGif([frame, frame], {}, { shouldCancel: () => true })).toThrowError(/cancelled/)
  })

  it('roundtrips larger multi-frame 4-color noise through LZW code growth/reset and local palettes', () => {
    const width = 64
    const height = 64
    const palette = [[255, 0, 0, 255], [0, 255, 0, 255], [0, 0, 255, 255], [255, 255, 0, 255]]
    const makeFrame = (seed: number): Uint8ClampedArray => {
      const data = new Uint8ClampedArray(width * height * 4)
      let state = seed >>> 0
      for (let i = 0; i < width * height; i += 1) {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0
        data.set(palette[(state >>> 24) & 3], i * 4)
      }
      return data
    }
    const frameA = makeFrame(1)
    const frameB = makeFrame(2)
    const result = encodeAnimatedGif(
      [{ data: frameA, width, height }, { data: frameB, width, height }],
      { delayMs: 40, loop: 2, transparent: false, background: '#ffffff' },
    )
    const parsed = parseGif(result.bytes)
    expect(parsed.frames).toHaveLength(2)
    expect(parsed.frames.map((frame) => frame.delayMs)).toEqual([40, 40])
    expect(Array.from(parsed.frames[0].data)).toEqual(Array.from(frameA))
    expect(Array.from(parsed.frames[1].data)).toEqual(Array.from(frameB))

    const bigWidth = 128
    const bigHeight = 128
    const palette8 = Array.from({ length: 8 }, (_, i) => [(i * 37) % 256, (i * 91) % 256, (i * 143) % 256, 255])
    const bigFrame = (seed: number): Uint8ClampedArray => {
      const data = new Uint8ClampedArray(bigWidth * bigHeight * 4)
      let state = seed >>> 0
      for (let i = 0; i < bigWidth * bigHeight; i += 1) {
        state = (Math.imul(state, 1103515245) + 12345) >>> 0
        data.set(palette8[(state >>> 16) & 7], i * 4)
      }
      return data
    }
    const bigA = bigFrame(7)
    const bigB = bigFrame(9)
    const bigResult = encodeAnimatedGif(
      [{ data: bigA, width: bigWidth, height: bigHeight }, { data: bigB, width: bigWidth, height: bigHeight }],
      { delayMs: 20, loop: 1, transparent: false, background: '#000000' },
    )
    const bigParsed = parseGif(bigResult.bytes)
    expect(bigParsed.frames).toHaveLength(2)
    expect(Array.from(bigParsed.frames[0].data)).toEqual(Array.from(bigA))
    expect(Array.from(bigParsed.frames[1].data)).toEqual(Array.from(bigB))
  })

  it('writes EOI at the widened width when the final 11-symbol prefix crosses the 4→5 bit boundary (two identical 11×1 frames)', () => {
    const indices = [0, 0, 1, 0, 2, 0, 3, 1, 1, 2, 1]
    const frame = rgbaFrame(indices)
    const result = encodeAnimatedGif(
      [{ ...frame, data: new Uint8ClampedArray(frame.data) }, { ...frame, data: new Uint8ClampedArray(frame.data) }],
      { delayMs: 20, loop: 0, transparent: false, background: '#ffffff' },
    )
    const parsed = parseGif(result.bytes)
    expect(parsed.frames).toHaveLength(2)
    for (const decoded of parsed.frames) expect(Array.from(decoded.data)).toEqual(Array.from(frame.data))
    for (const frameIndex of [0, 1]) {
      const lzw = extractFrameLzw(result.bytes, frameIndex)
      expect(lzw.minCodeSize).toBe(2)
      expect(Array.from(lzw.data)).toEqual(Array.from(encodeGifLzwCodeBits(Uint8Array.from(indices), 2)))
      const trace = strictReadLzw(lzw.data, 2)
      // The last 4-bit prefix ends at bit 44; reading it makes the decoder add
      // code 15 and widen to 5 bits, so EOI is the 5-bit code 5 at bit 44.
      expect(trace.codes[trace.codes.length - 2]).toMatchObject({ width: 4, bitOffset: 40 })
      expect(trace.eoi).toMatchObject({ code: 5, width: 5, bitOffset: 44 })
      expect(trace.eoiWidth).toBe(5)
      expect(trace.widenedForEoi).toBe(true)
      expect(trace.maxWidth).toBe(5)
      expect(trace.paddingBits).toBeLessThan(8)
    }
  })

  it('roundtrips neighboring 7..15 symbol lengths around the final-prefix boundary through full GIF decode', () => {
    const base = [0, 0, 1, 0, 2, 0, 3, 1, 1, 2, 1]
    for (const length of [7, 8, 9, 10, 11, 12, 13, 14, 15]) {
      const indices = Array.from({ length }, (_, index) => base[index % base.length])
      const frame = rgbaFrame(indices)
      const result = encodeAnimatedGif(
        [{ ...frame, data: new Uint8ClampedArray(frame.data) }, { ...frame, data: new Uint8ClampedArray(frame.data) }],
        { delayMs: 30, loop: 1, transparent: false, background: '#ffffff' },
      )
      const parsed = parseGif(result.bytes)
      expect(Array.from(parsed.frames[0].data), `length ${length}`).toEqual(Array.from(frame.data))
      expect(Array.from(parsed.frames[1].data), `length ${length}`).toEqual(Array.from(frame.data))
      const lzw = extractFrameLzw(result.bytes, 0)
      const trace = strictReadLzw(lzw.data, 2)
      const expectedEoi = length === 11 || length === 12 ? 5 : length <= 10 ? 4 : 5
      expect(trace.eoiWidth, `length ${length}`).toBe(expectedEoi)
      if (length === 11 || length === 12) {
        expect(trace.widenedForEoi, `length ${length}`).toBe(true)
      } else if (length <= 10) {
        expect(trace.widenedForEoi, `length ${length}`).toBe(false)
      }
    }
  })

  it('handles final-prefix EOI width growth at every code size and keeps the 12-bit cap', () => {
    const boundaryLengths = [
      { length: 3, eoiWidth: 4, widened: true },
      { length: 13, eoiWidth: 5, widened: true },
      { length: 43, eoiWidth: 6, widened: true },
      { length: 115, eoiWidth: 7, widened: true },
      { length: 289, eoiWidth: 8, widened: true },
      { length: 708, eoiWidth: 9, widened: true },
      { length: 1659, eoiWidth: 10, widened: true },
      { length: 3861, eoiWidth: 11, widened: true },
      { length: 19563, eoiWidth: 12, widened: false },
    ]
    for (const testCase of boundaryLengths) {
      const indices = lcgIndices(1, testCase.length)
      const trace = strictReadLzw(encodeGifLzwCodeBits(indices, 2), 2)
      expect(trace.eoiWidth, `length ${testCase.length}`).toBe(testCase.eoiWidth)
      expect(trace.eoi.code, `length ${testCase.length}`).toBe(5)
      expect(trace.widenedForEoi, `length ${testCase.length}`).toBe(testCase.widened)
      expect(trace.maxWidth, `length ${testCase.length}`).toBeLessThanOrEqual(12)
      if (testCase.widened) {
        const previous = trace.codes[trace.codes.length - 2]
        expect(previous.width, `length ${testCase.length}`).toBe(testCase.eoiWidth - 1)
      }
    }
  })
})
