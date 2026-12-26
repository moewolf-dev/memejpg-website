import { describe, expect, it } from 'vitest'

import { parseGif } from './gif'

/** Minimal test-only GIF writer: global palette, per-frame rect, LZW literal encoder. */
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
  // Emit clear + literal repeatedly so the code width never changes; this is a
  // valid GIF LZW stream that exercises clear handling without an encoder table.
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

/** 4-colour palette: 0 black, 1 red, 2 green, 3 blue. */
function buildGif(width: number, height: number, frames: FrameSpec[], loop = 0): Uint8Array {
  const w = new Writer()
  w.ascii('GIF89a')
  w.u16(width)
  w.u16(height)
  w.u8(0x81) // global colour table, 4 entries (2 bits)
  w.u8(0)
  w.u8(0)
  for (const color of [0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255]) w.u8(color)
  w.u8(0x21)
  w.u8(0xff)
  w.u8(11)
  w.ascii('NETSCAPE2.0')
  w.u8(3)
  w.u8(1)
  w.u16(loop)
  w.u8(0)
  for (const frame of frames) {
    const transparent = frame.transparentIndex !== undefined
    w.u8(0x21)
    w.u8(0xf9)
    w.u8(4)
    w.u8((frame.disposal << 2) | (transparent ? 1 : 0))
    w.u16(frame.delayCs)
    w.u8(transparent ? frame.transparentIndex! : 0)
    w.u8(0)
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

const rgba = (data: Uint8ClampedArray, width: number, x: number, y: number) =>
  Array.from(data.slice((y * width + x) * 4, (y * width + x) * 4 + 4))

describe('GIF frame parsing and compositing', () => {
  it('composites frames with transparency overlay, disposal 2 clear, delay and loop metadata', () => {
    const gif = buildGif(
      4,
      4,
      [
        { left: 0, top: 0, width: 4, height: 4, indices: Array(16).fill(1), delayCs: 5, disposal: 1 },
        {
          left: 1,
          top: 1,
          width: 2,
          height: 2,
          indices: [2, 2, 2, 0],
          delayCs: 12,
          disposal: 2,
          transparentIndex: 0,
        },
        { left: 2, top: 2, width: 2, height: 2, indices: [3, 3, 3, 3], delayCs: 8, disposal: 1 },
      ],
      3,
    )
    const parsed = parseGif(gif)
    expect(parsed).toMatchObject({ width: 4, height: 4, loop: 3 })
    expect(parsed.frames.map((frame) => frame.delayMs)).toEqual([50, 120, 80])
    expect(parsed.frames.map((frame) => frame.disposal)).toEqual([1, 2, 1])
    expect(parsed.frames.map((frame) => frame.transparent)).toEqual([false, true, false])
    expect(rgba(parsed.frames[0].data, 4, 0, 0)).toEqual([255, 0, 0, 255])
    // Frame 2: green overlay; transparent pixel keeps underlying red; red stays elsewhere.
    expect(rgba(parsed.frames[1].data, 4, 1, 1)).toEqual([0, 255, 0, 255])
    expect(rgba(parsed.frames[1].data, 4, 2, 2)).toEqual([255, 0, 0, 255])
    // Frame 3: disposal 2 cleared frame 2's 2×2 rect to transparent before drawing blue.
    expect(rgba(parsed.frames[2].data, 4, 0, 0)).toEqual([255, 0, 0, 255])
    expect(rgba(parsed.frames[2].data, 4, 1, 1)).toEqual([0, 0, 0, 0])
    expect(rgba(parsed.frames[2].data, 4, 2, 2)).toEqual([0, 0, 255, 255])
    expect(rgba(parsed.frames[2].data, 4, 3, 3)).toEqual([0, 0, 255, 255])
  })

  it('supports disposal 3 restore-previous and interlaced frames', () => {
    const gif = buildGif(2, 2, [
      { left: 0, top: 0, width: 2, height: 2, indices: [1, 1, 1, 1], delayCs: 1, disposal: 1 },
      { left: 0, top: 0, width: 1, height: 1, indices: [2], delayCs: 2, disposal: 3 },
      { left: 1, top: 1, width: 1, height: 1, indices: [3], delayCs: 3, disposal: 1 },
    ])
    const parsed = parseGif(gif)
    expect(rgba(parsed.frames[1].data, 2, 0, 0)).toEqual([0, 255, 0, 255])
    // Disposal 3 restores the canvas to before frame 2 (all red) before frame 3 draws blue.
    expect(rgba(parsed.frames[2].data, 2, 0, 0)).toEqual([255, 0, 0, 255])
    expect(rgba(parsed.frames[2].data, 2, 1, 1)).toEqual([0, 0, 255, 255])

    const interlaced = buildGif(1, 4, [{ left: 0, top: 0, width: 1, height: 4, indices: [1, 2, 3, 0], delayCs: 1, disposal: 0 }])
    // Flip the image descriptor packed byte's interlace bit (find 0x2c descriptor).
    const index = interlaced.indexOf(0x2c)
    interlaced[index + 9] |= 0x40
    // Interlace passes for height 4: row 0, then row 2, then rows 1 and 3.
    const frame = parseGif(interlaced).frames[0]
    expect(frame.data[3]).toBe(255) // row 0 alpha byte
    expect(rgba(frame.data, 1, 0, 0)).toEqual([255, 0, 0, 255])
    expect(rgba(frame.data, 1, 0, 1)).toEqual([0, 0, 255, 255])
    expect(rgba(frame.data, 1, 0, 2)).toEqual([0, 255, 0, 255])
    expect(rgba(frame.data, 1, 0, 3)).toEqual([0, 0, 0, 255])
  })

  it('rejects invalid, truncated and limit-exceeding GIF streams', () => {
    expect(() => parseGif(Uint8Array.from([1, 2, 3]))).toThrow('not a GIF')
    const valid = buildGif(4, 4, [{ left: 0, top: 0, width: 4, height: 4, indices: Array(16).fill(1), delayCs: 1, disposal: 1 }])
    expect(() => parseGif(valid.subarray(0, valid.length - 1))).toThrow('truncated GIF')
    const emptyGif = buildGif(4, 4, [])
    expect(() => parseGif(emptyGif)).toThrow('no frames')
    expect(() =>
      parseGif(valid, { maxFrames: 100, maxPixelsPerFrame: 8, maxTotalPixels: 8 }),
    ).toThrow('exceeds')
  })
})
