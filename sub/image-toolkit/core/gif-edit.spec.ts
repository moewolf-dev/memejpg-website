import { describe, expect, it } from 'vitest'

import {
  DEFAULT_GIF_EDIT_CONFIG,
  editGif,
  GIF_EDIT_SEMANTICS,
  normalizeGifEditConfig,
  parseGifEditConfig,
} from './gif-edit'

function expectCode(run: () => unknown, code: string): void {
  let caught: unknown
  try {
    run()
  } catch (error) {
    caught = error
  }
  expect((caught as { code?: string } | undefined)?.code).toBe(code)
}


/** Test-only minimal GIF writer: global palette, per-frame rect, literal LZW codes. */
class Writer {
  bytes: number[] = []
  u8(value: number): void {
    this.bytes.push(value & 255)
  }
  u16(value: number): void {
    this.u8(value)
    this.u8(value >> 8)
  }
  ascii(text: string): void {
    for (const char of text) this.u8(char.charCodeAt(0))
  }
}

function lzwLiteral(indices: number[], minCodeSize: number): number[] {
  const clear = 1 << minCodeSize
  const end = clear + 1
  const size = minCodeSize + 1
  const codes: number[] = [clear]
  for (const value of indices) codes.push(value, clear)
  codes.push(end)
  const out: number[] = []
  let acc = 0
  let bits = 0
  for (const code of codes) {
    acc |= code << bits
    bits += size
    while (bits >= 8) {
      out.push(acc & 255)
      acc >>>= 8
      bits -= 8
    }
  }
  if (bits > 0) out.push(acc & 255)
  return out
}

function subBlocks(data: number[]): number[] {
  const out: number[] = []
  for (let offset = 0; offset < data.length; offset += 255) {
    const part = data.slice(offset, offset + 255)
    out.push(part.length, ...part)
  }
  out.push(0)
  return out
}

interface FrameSpec {
  left: number
  top: number
  width: number
  height: number
  indices: number[]
  delayCs: number
  disposal: number
  transparentIndex?: number
}

/** 4-colour global palette: 0 black, 1 red, 2 green, 3 blue. */
function buildGif(width: number, height: number, frames: FrameSpec[], loop = 0, version = 'GIF89a'): Uint8Array {
  const w = new Writer()
  w.ascii(version)
  w.u16(width)
  w.u16(height)
  w.u8(0x81)
  w.u8(0)
  w.u8(0)
  for (const color of [0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255]) w.u8(color)
  if (version === 'GIF89a') {
    w.u8(0x21)
    w.u8(0xff)
    w.u8(11)
    w.ascii('NETSCAPE2.0')
    w.u8(3)
    w.u8(1)
    w.u16(loop)
    w.u8(0)
  }
  for (const frame of frames) {
    const transparent = frame.transparentIndex !== undefined
    if (version === 'GIF89a') {
      w.u8(0x21)
      w.u8(0xf9)
      w.u8(4)
      w.u8((frame.disposal << 2) | (transparent ? 1 : 0))
      w.u16(frame.delayCs)
      w.u8(transparent ? frame.transparentIndex! : 0)
      w.u8(0)
    }
    w.u8(0x2c)
    w.u16(frame.left)
    w.u16(frame.top)
    w.u16(frame.width)
    w.u16(frame.height)
    w.u8(0)
    w.u8(2)
    for (const byte of subBlocks(lzwLiteral(frame.indices, 2))) w.u8(byte)
  }
  w.u8(0x3b)
  return Uint8Array.from(w.bytes)
}

interface DecodedFrame {
  data: Uint8ClampedArray
  delayMs: number
  disposal: number
  transparent: boolean
  transparentIndex: number
  left: number
  top: number
  width: number
  height: number
  localPalette: boolean
}

interface DecodedGif {
  version: string
  width: number
  height: number
  loop: number | null
  frames: DecodedFrame[]
}

function readSubBlocks(bytes: Uint8Array, start: number): { data: Uint8Array; next: number } {
  const parts: Uint8Array[] = []
  let offset = start
  let total = 0
  for (;;) {
    if (offset >= bytes.length) throw new Error('truncated sub-blocks')
    const length = bytes[offset]
    offset += 1
    if (length === 0) break
    if (offset + length > bytes.length) throw new Error('truncated sub-block payload')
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

function lzwDecode(minCodeSize: number, data: Uint8Array, expected: number): Uint8Array {
  const clear = 1 << minCodeSize
  const eoi = clear + 1
  const prefix = new Int16Array(4096)
  const suffix = new Uint8Array(4096)
  const stack = new Uint8Array(4096)
  const output = new Uint8Array(expected)
  let codeSize = minCodeSize + 1
  let nextCode = eoi + 1
  let oldCode = -1
  let firstChar = 0
  let accumulator = 0
  let bits = 0
  let byteOffset = 0
  let outOffset = 0
  while (outOffset < expected) {
    while (bits < codeSize) {
      if (byteOffset >= data.length) throw new Error('truncated LZW stream')
      accumulator |= data[byteOffset] << bits
      bits += 8
      byteOffset += 1
    }
    const code = accumulator & ((1 << codeSize) - 1)
    accumulator >>>= codeSize
    bits -= codeSize
    if (code === clear) {
      codeSize = minCodeSize + 1
      nextCode = eoi + 1
      oldCode = -1
      continue
    }
    if (code === eoi) break
    if (code > nextCode || (code === nextCode && oldCode < 0)) throw new Error('invalid LZW code')
    let inCode = code
    let stackSize = 0
    if (code === nextCode) {
      stack[stackSize++] = firstChar
      inCode = oldCode
    }
    while (inCode >= clear) {
      if (stackSize >= 4096 || inCode >= 4096) throw new Error('LZW dictionary overflow')
      stack[stackSize++] = suffix[inCode]
      inCode = prefix[inCode]
    }
    stack[stackSize++] = inCode & 255
    firstChar = inCode & 255
    while (stackSize > 0 && outOffset < expected) output[outOffset++] = stack[--stackSize]
    if (oldCode >= 0 && nextCode < 4096) {
      prefix[nextCode] = oldCode
      suffix[nextCode] = firstChar
      nextCode += 1
      if (nextCode === 1 << codeSize && codeSize < 12) codeSize += 1
    }
    oldCode = code
  }
  return output
}

function u16le(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8)
}

/** Independent GIF89a decoder used only to verify tool output bytes/pixels. */
function decodeGif(bytes: Uint8Array): DecodedGif {
  const version = String.fromCharCode(...bytes.subarray(0, 6))
  if (version !== 'GIF89a' && version !== 'GIF87a') throw new Error('not a GIF')
  const width = u16le(bytes, 6)
  const height = u16le(bytes, 8)
  const packed = bytes[10]
  let offset = 13
  let globalPalette: Uint8Array | null = null
  if (packed & 0x80) {
    const size = 3 * (1 << ((packed & 7) + 1))
    globalPalette = bytes.subarray(offset, offset + size)
    offset += size
  }
  let loop: number | null = null
  interface Gce {
    disposal: number
    transparent: boolean
    delayCs: number
    transparentIndex: number
  }
  let gce: Gce | null = null
  const canvas = new Uint8ClampedArray(width * height * 4)
  let previous: { disposal: number; left: number; top: number; width: number; height: number } | null = null
  let snapshotBefore: Uint8ClampedArray | null = null
  const frames: DecodedFrame[] = []
  let terminated = false
  while (offset < bytes.length) {
    const block = bytes[offset]
    offset += 1
    if (block === 0x3b) {
      terminated = true
      break
    }
    if (block === 0x21) {
      const label = bytes[offset]
      offset += 1
      if (label === 0xf9) {
        const size = bytes[offset]
        const flags = bytes[offset + 1]
        const delayCs = u16le(bytes, offset + 2)
        const transparentIndex = bytes[offset + 4]
        offset += 1 + size
        const skipped = readSubBlocks(bytes, offset)
        offset = skipped.next
        gce = { disposal: (flags >> 2) & 7, transparent: (flags & 1) === 1, delayCs, transparentIndex }
      } else if (label === 0xff) {
        const size = bytes[offset]
        const id = String.fromCharCode(...bytes.subarray(offset + 1, offset + 1 + size))
        offset += 1 + size
        const data = readSubBlocks(bytes, offset)
        offset = data.next
        if (id === 'NETSCAPE2.0' && data.data.length >= 3 && data.data[0] === 1) loop = u16le(data.data, 1)
      } else {
        const skipped = readSubBlocks(bytes, offset)
        offset = skipped.next
      }
      continue
    }
    if (block !== 0x2c) throw new Error(`unexpected block ${block}`)
    const left = u16le(bytes, offset)
    const top = u16le(bytes, offset + 2)
    const frameWidth = u16le(bytes, offset + 4)
    const frameHeight = u16le(bytes, offset + 6)
    const imageFlags = bytes[offset + 8]
    offset += 9
    let palette = globalPalette
    const localPalette = (imageFlags & 0x80) !== 0
    if (localPalette) {
      const size = 3 * (1 << ((imageFlags & 7) + 1))
      palette = bytes.subarray(offset, offset + size)
      offset += size
    }
    if (!palette) throw new Error('missing palette')
    const minCodeSize = bytes[offset]
    offset += 1
    const imageData = readSubBlocks(bytes, offset)
    offset = imageData.next
    if (previous) {
      if (previous.disposal === 2) {
        for (let y = 0; y < previous.height; y += 1) {
          for (let x = 0; x < previous.width; x += 1) {
            const at = ((previous.top + y) * width + previous.left + x) * 4
            canvas[at] = 0
            canvas[at + 1] = 0
            canvas[at + 2] = 0
            canvas[at + 3] = 0
          }
        }
      } else if (previous.disposal === 3 && snapshotBefore) {
        canvas.set(snapshotBefore)
      }
    }
    const currentSnapshot = gce?.disposal === 3 ? new Uint8ClampedArray(canvas) : null
    const indices = lzwDecode(minCodeSize, imageData.data, frameWidth * frameHeight)
    const transparentIndex = gce?.transparent ? gce.transparentIndex : -1
    for (let y = 0; y < frameHeight; y += 1) {
      for (let x = 0; x < frameWidth; x += 1) {
        const paletteIndex = indices[y * frameWidth + x]
        if (paletteIndex === transparentIndex) continue
        if (paletteIndex * 3 + 2 >= palette.length) throw new Error('palette index out of range')
        const at = ((top + y) * width + left + x) * 4
        canvas[at] = palette[paletteIndex * 3]
        canvas[at + 1] = palette[paletteIndex * 3 + 1]
        canvas[at + 2] = palette[paletteIndex * 3 + 2]
        canvas[at + 3] = 255
      }
    }
    frames.push({
      data: new Uint8ClampedArray(canvas),
      delayMs: (gce?.delayCs ?? 0) * 10,
      disposal: gce?.disposal ?? 0,
      transparent: gce?.transparent ?? false,
      transparentIndex,
      left,
      top,
      width: frameWidth,
      height: frameHeight,
      localPalette,
    })
    previous = { disposal: gce?.disposal ?? 0, left, top, width: frameWidth, height: frameHeight }
    snapshotBefore = currentSnapshot
    gce = null
  }
  if (!terminated) throw new Error('missing trailer')
  return { version, width, height, loop, frames }
}

function rgbaAt(data: Uint8ClampedArray, width: number, x: number, y: number): number[] {
  const at = (y * width + x) * 4
  return Array.from(data.slice(at, at + 4))
}

const BASE_FRAMES: FrameSpec[] = [
  { left: 0, top: 0, width: 4, height: 4, indices: Array(16).fill(1), delayCs: 5, disposal: 1 },
  { left: 1, top: 1, width: 2, height: 2, indices: [2, 2, 2, 0], delayCs: 12, disposal: 2, transparentIndex: 0 },
  { left: 2, top: 2, width: 2, height: 2, indices: [3, 3, 3, 3], delayCs: 8, disposal: 1 },
]

describe('gif-edit core', () => {
  it('normalizes and validates configuration with stable warnings and errors', () => {
    expect(normalizeGifEditConfig(undefined)).toEqual({ config: DEFAULT_GIF_EDIT_CONFIG, warnings: [] })
    expect(
      normalizeGifEditConfig({
        startFrame: '2',
        endFrame: 3,
        reverse: true,
        speed: '0.5',
        frameStep: 2,
        loop: 7,
      }).config,
    ).toEqual({ startFrame: 2, endFrame: 3, reverse: true, speed: 0.5, frameStep: 2, loop: 7 })
    expect(
      normalizeGifEditConfig({
        startFrame: 0,
        endFrame: 101,
        reverse: 'yes',
        speed: 9,
        frameStep: 11,
        loop: -1,
      }),
    ).toEqual({
      config: DEFAULT_GIF_EDIT_CONFIG,
      warnings: [
        { field: 'startFrame', reason: 'expected-integer-1-100' },
        { field: 'endFrame', reason: 'expected-integer-0-100' },
        { field: 'reverse', reason: 'expected-boolean' },
        { field: 'speed', reason: 'expected-number-0.25-4' },
        { field: 'frameStep', reason: 'expected-integer-1-10' },
        { field: 'loop', reason: 'expected-integer-0-65535' },
      ],
    })
    expect(normalizeGifEditConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
    expect(parseGifEditConfig(undefined)).toEqual(DEFAULT_GIF_EDIT_CONFIG)
    expect(parseGifEditConfig({ speed: '2', reverse: true })).toEqual({ ...DEFAULT_GIF_EDIT_CONFIG, speed: 2, reverse: true })
    for (const bad of [
      'bad',
      { startFrame: 0 },
      { endFrame: 101 },
      { reverse: 'true' },
      { speed: 0.1 },
      { speed: 5 },
      { frameStep: 0 },
      { frameStep: 2.5 },
      { loop: 65536 },
    ]) {
      expectCode(() => parseGifEditConfig(bad), 'GIFEDIT-1001')
    }
  })

  it('edits real animated GIF input: slice, reverse, speed, loop, full-frame composition, transparency and disposal', () => {
    const source = buildGif(4, 4, BASE_FRAMES, 1)
    const result = editGif(source, { startFrame: 1, endFrame: 3, reverse: true, speed: 2, frameStep: 1, loop: 3 })
    expect(result.semantics).toBe(GIF_EDIT_SEMANTICS)
    expect(result).toMatchObject({
      width: 4,
      height: 4,
      sourceFrames: 3,
      outputFrames: 3,
      startFrame: 1,
      endFrame: 3,
      reverse: true,
      speed: 2,
      frameStep: 1,
      loop: 3,
      sourceLoop: 1,
      frameDelaysMs: [40, 60, 30],
      transparentFrames: 1,
      sourcePixels: 48,
      totalPixels: 48,
      outputBytes: result.bytes.length,
    })
    expect(result.outputBytes).toBeLessThan(64 * 1024 * 1024)
    expect(result.operations).toBeGreaterThan(0)
    expect(result.operations).toBeLessThanOrEqual(128_000_000)

    const decoded = decodeGif(result.bytes)
    expect(decoded.version).toBe('GIF89a')
    expect([decoded.width, decoded.height]).toEqual([4, 4])
    expect(decoded.loop).toBe(3)
    expect(decoded.frames).toHaveLength(3)
    expect(decoded.frames.map((frame) => frame.delayMs)).toEqual([40, 60, 30])
    expect(decoded.frames.every((frame) => frame.disposal === 2 && frame.localPalette)).toBe(true)
    expect(decoded.frames.every((frame) => frame.left === 0 && frame.top === 0 && frame.width === 4 && frame.height === 4)).toBe(true)
    expect(decoded.frames.map((frame) => frame.transparent)).toEqual([true, false, false])

    // Frame 0 is the reversed original frame 3: red canvas with disposal-2 cleared hole and blue 2x2 block.
    expect(rgbaAt(decoded.frames[0].data, 4, 0, 0)).toEqual([255, 0, 0, 255])
    expect(rgbaAt(decoded.frames[0].data, 4, 1, 1)).toEqual([0, 0, 0, 0])
    expect(rgbaAt(decoded.frames[0].data, 4, 2, 1)).toEqual([0, 0, 0, 0])
    expect(rgbaAt(decoded.frames[0].data, 4, 1, 2)).toEqual([0, 0, 0, 0])
    expect(rgbaAt(decoded.frames[0].data, 4, 2, 2)).toEqual([0, 0, 255, 255])
    expect(rgbaAt(decoded.frames[0].data, 4, 3, 3)).toEqual([0, 0, 255, 255])

    // Frame 1 is the original frame 2 composited over frame 1: green overlay keeps red at transparent pixel.
    expect(rgbaAt(decoded.frames[1].data, 4, 0, 0)).toEqual([255, 0, 0, 255])
    expect(rgbaAt(decoded.frames[1].data, 4, 1, 1)).toEqual([0, 255, 0, 255])
    expect(rgbaAt(decoded.frames[1].data, 4, 2, 1)).toEqual([0, 255, 0, 255])
    expect(rgbaAt(decoded.frames[1].data, 4, 2, 2)).toEqual([255, 0, 0, 255])

    // Frame 2 is the original first frame: opaque red.
    expect(Array.from(decoded.frames[2].data)).toEqual(Array.from({ length: 64 }, (_, index) => (index % 4 === 3 ? 255 : index % 4 === 0 ? 255 : 0)))
  })

  it('keeps frameStep order after an optional reverse, trims frames and preserves opacity without transparency flag', () => {
    const source = buildGif(4, 4, BASE_FRAMES, 0)
    const result = editGif(source, { startFrame: 1, endFrame: 3, reverse: false, speed: 0.5, frameStep: 2, loop: 7 })
    expect(result.outputFrames).toBe(2)
    expect(result.frameDelaysMs).toEqual([100, 160])
    expect(result.transparentFrames).toBe(1)
    const decoded = decodeGif(result.bytes)
    expect(decoded.loop).toBe(7)
    expect(decoded.frames).toHaveLength(2)
    expect(decoded.frames.map((frame) => frame.delayMs)).toEqual([100, 160])
    expect(rgbaAt(decoded.frames[0].data, 4, 0, 0)).toEqual([255, 0, 0, 255])
    expect(rgbaAt(decoded.frames[0].data, 4, 1, 1)).toEqual([255, 0, 0, 255])
    expect(rgbaAt(decoded.frames[1].data, 4, 1, 1)).toEqual([0, 0, 0, 0])
    expect(rgbaAt(decoded.frames[1].data, 4, 2, 2)).toEqual([0, 0, 255, 255])

    const reversedStep = editGif(source, { startFrame: 1, endFrame: 3, reverse: true, frameStep: 2 })
    expect(reversedStep.outputFrames).toBe(2)
    expect(reversedStep.frameDelaysMs).toEqual([80, 50])
    const reversedDecoded = decodeGif(reversedStep.bytes)
    expect(reversedDecoded.loop).toBe(0)
    expect(reversedDecoded.frames).toHaveLength(2)
    // Reverse [f2,f1,f0] then keep indices 0 and 2 -> [f2, f0].
    expect(rgbaAt(reversedDecoded.frames[0].data, 4, 1, 1)).toEqual([0, 0, 0, 0])
    expect(rgbaAt(reversedDecoded.frames[1].data, 4, 1, 1)).toEqual([255, 0, 0, 255])
    expectCode(() => editGif(source, { startFrame: 2, endFrame: 0, reverse: true, frameStep: 2 }), 'GIFEDIT-1001')
  })

  it('rejects single-frame input, out-of-range ranges, too-few outputs, corrupt input and limit violations', () => {
    const valid = buildGif(4, 4, BASE_FRAMES, 0)
    expectCode(() => editGif(new Uint8Array([1, 2, 3]), {}), 'GIFEDIT-1002')
    expectCode(() => editGif(valid.subarray(0, valid.length - 1), {}), 'GIFEDIT-1002')
    expectCode(() => editGif(buildGif(4, 4, [BASE_FRAMES[0]], 0), {}), 'GIFEDIT-1002')
    expectCode(() => editGif(valid, { startFrame: 99 }), 'GIFEDIT-1001')
    expectCode(() => editGif(valid, { startFrame: 3, endFrame: 2 }), 'GIFEDIT-1001')
    expectCode(() => editGif(valid, { startFrame: 1, endFrame: 9 }), 'GIFEDIT-1001')
    expectCode(() => editGif(valid, { startFrame: 1, endFrame: 1 }), 'GIFEDIT-1001')
    expectCode(() => editGif(valid, { startFrame: 1, endFrame: 2, frameStep: 2 }), 'GIFEDIT-1001')

    const oversized = new Uint8Array(32)
    oversized.set([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0xb8, 0x0b, 0x01, 0x00], 0)
    expectCode(() => editGif(oversized, {}), 'GIFEDIT-1004')

    const manyFrames: FrameSpec[] = Array.from({ length: 101 }, () => ({
      left: 0,
      top: 0,
      width: 1,
      height: 1,
      indices: [1],
      delayCs: 1,
      disposal: 1,
    }))
    expectCode(() => editGif(buildGif(1, 1, manyFrames, 0), {}), 'GIFEDIT-1004')

    expectCode(() => editGif(valid, 'bad'), 'GIFEDIT-1001')
  })

  it('accepts GIF87a input and supports cancellation at safe boundaries', () => {
    const gif87 = buildGif(2, 2, [
      { left: 0, top: 0, width: 2, height: 2, indices: [1, 1, 1, 1], delayCs: 0, disposal: 0 },
      { left: 0, top: 0, width: 2, height: 2, indices: [2, 2, 2, 2], delayCs: 0, disposal: 0 },
    ], 0, 'GIF87a')
    const result = editGif(gif87, { loop: 5 })
    expect(result.sourceLoop).toBeNull()
    expect(result.frameDelaysMs).toEqual([10, 10])
    expect(decodeGif(result.bytes).frames.map((frame) => frame.delayMs)).toEqual([10, 10])
    expectCode(() => editGif(gif87, {}, { shouldCancel: () => true }), 'GIFEDIT-9001')
    let calls = 0
    expectCode(() => editGif(gif87, {}, { shouldCancel: () => (calls += 1) >= 2 }), 'GIFEDIT-9001')
  })
})
