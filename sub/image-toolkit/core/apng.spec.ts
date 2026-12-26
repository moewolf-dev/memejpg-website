import { deflateSync, inflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'

import { parseApng } from './apng'

const inflate = async (compressed: Uint8Array, maxBytes: number): Promise<Uint8Array> => {
  const output = new Uint8Array(inflateSync(compressed))
  if (output.length > maxBytes) throw new Error('inflate output exceeds limit')
  return output
}

function u16(value: number): number[] {
  return [(value >>> 8) & 255, value & 255]
}
function u32(value: number): number[] {
  return [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255]
}
function ascii(text: string): number[] {
  return Array.from(text).map((char) => char.charCodeAt(0))
}
function chunk(type: string, data: number[]): number[] {
  return [...u32(data.length), ...ascii(type), ...data, 0, 0, 0, 0]
}
function rgbaScanlines(width: number, height: number, pixels: number[][]): number[] {
  const raw: number[] = []
  for (let y = 0; y < height; y += 1) {
    raw.push(0)
    for (let x = 0; x < width; x += 1) raw.push(...pixels[y * width + x])
  }
  return raw
}

interface ApngFrameSpec {
  x: number
  y: number
  width: number
  height: number
  pixels: number[][]
  delayNum: number
  delayDen: number
  dispose: number
  blend: number
}

function buildApng(width: number, height: number, frames: ApngFrameSpec[], includePoster = false): Uint8Array {
  let seq = 0
  const chunks: number[] = [
    ...chunk('IHDR', [...u32(width), ...u32(height), 8, 6, 0, 0, 0]),
    ...chunk('acTL', [...u32(frames.length), ...u32(2)]),
  ]
  if (includePoster) {
    chunks.push(...chunk('IDAT', Array.from(deflateSync(Buffer.from(rgbaScanlines(width, height, Array.from({ length: width * height }, () => [1, 2, 3, 255])))))))
  }
  let first = true
  for (const frame of frames) {
    chunks.push(
      ...chunk('fcTL', [
        ...u32(seq++),
        ...u32(frame.width),
        ...u32(frame.height),
        ...u32(frame.x),
        ...u32(frame.y),
        ...u16(frame.delayNum),
        ...u16(frame.delayDen),
        frame.dispose,
        frame.blend,
      ]),
    )
    const compressed = Array.from(deflateSync(Buffer.from(rgbaScanlines(frame.width, frame.height, frame.pixels))))
    if (first && !includePoster) {
      chunks.push(...chunk('IDAT', compressed))
    } else {
      chunks.push(...chunk('fdAT', [...u32(seq++), ...compressed]))
    }
    first = false
  }
  chunks.push(...chunk('IEND', []))
  return Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...chunks])
}

const px = (data: Uint8ClampedArray, width: number, x: number, y: number) =>
  Array.from(data.slice((y * width + x) * 4, (y * width + x) * 4 + 4))

describe('APNG frame parsing and compositing', () => {
  it('composites fcTL/blend/dispose frames with delays, offsets and source-over alpha', async () => {
    const red = [255, 0, 0, 255]
    const green = [0, 255, 0, 255]
    const halfGreen = [0, 255, 0, 128]
    const blue = [0, 0, 255, 255]
    const yellow = [255, 255, 0, 255]
    const transparent = [0, 0, 0, 0]
    const apng = buildApng(4, 4, [
      { x: 0, y: 0, width: 4, height: 4, pixels: Array(16).fill(red), delayNum: 1, delayDen: 10, dispose: 0, blend: 0 },
      {
        x: 1,
        y: 1,
        width: 2,
        height: 2,
        pixels: [green, halfGreen, transparent, blue],
        delayNum: 1,
        delayDen: 4,
        dispose: 2,
        blend: 1,
      },
      { x: 2, y: 2, width: 2, height: 2, pixels: Array(4).fill(yellow), delayNum: 3, delayDen: 20, dispose: 0, blend: 0 },
    ])
    const parsed = await parseApng(apng, inflate)
    expect(parsed).toMatchObject({ width: 4, height: 4, plays: 2 })
    expect(parsed.frames.map((frame) => frame.delayMs)).toEqual([100, 250, 150])
    expect(parsed.frames.map((frame) => frame.delayDen)).toEqual([10, 4, 20])
    expect(parsed.frames.map((frame) => frame.disposeOp)).toEqual([0, 2, 0])
    expect(px(parsed.frames[0].data, 4, 0, 0)).toEqual(red)
    expect(px(parsed.frames[1].data, 4, 1, 1)).toEqual(green)
    // Half-transparent green over red -> [127,128,0,255].
    expect(px(parsed.frames[1].data, 4, 2, 1)).toEqual([127, 128, 0, 255])
    expect(px(parsed.frames[1].data, 4, 1, 2)).toEqual(red)
    expect(px(parsed.frames[1].data, 4, 2, 2)).toEqual(blue)
    // Frame 3: disposal 2 restored frame 1's red before source-overwriting yellow.
    expect(px(parsed.frames[2].data, 4, 0, 0)).toEqual(red)
    expect(px(parsed.frames[2].data, 4, 1, 1)).toEqual(red)
    expect(px(parsed.frames[2].data, 4, 2, 2)).toEqual(yellow)
    expect(px(parsed.frames[2].data, 4, 3, 3)).toEqual(yellow)
    expect(parsed.frames[2].transparent).toBe(true)
  })

  it('ignores a non-animated poster IDAT when the first fcTL follows it', async () => {
    const red = [255, 0, 0, 255]
    const apng = buildApng(
      2,
      2,
      [
        { x: 0, y: 0, width: 2, height: 2, pixels: Array(4).fill(red), delayNum: 2, delayDen: 0, dispose: 0, blend: 0 },
        { x: 0, y: 0, width: 1, height: 1, pixels: [[0, 255, 0, 255]], delayNum: 1, delayDen: 2, dispose: 0, blend: 0 },
      ],
      true,
    )
    const parsed = await parseApng(apng, inflate)
    expect(parsed.frames).toHaveLength(2)
    expect(parsed.frames[0].delayMs).toBe(20) // delayDen 0 is treated as 100
    expect(px(parsed.frames[0].data, 2, 0, 0)).toEqual(red)
    expect(px(parsed.frames[1].data, 2, 0, 0)).toEqual([0, 255, 0, 255])
    expect(px(parsed.frames[1].data, 2, 1, 1)).toEqual(red)
  })

  it('rejects static PNGs, count mismatches, unsupported variants and limits', async () => {
    const png = Uint8Array.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      ...chunk('IHDR', [...u32(1), ...u32(1), 8, 6, 0, 0, 0]),
      ...chunk('IDAT', Array.from(deflateSync(Buffer.from([0, 0, 0, 0, 255])))),
      ...chunk('IEND', []),
    ])
    await expect(parseApng(png, inflate)).rejects.toThrow('static PNG is not an APNG')
    const apng = buildApng(2, 2, [{ x: 0, y: 0, width: 2, height: 2, pixels: Array(4).fill([255, 0, 0, 255]), delayNum: 1, delayDen: 10, dispose: 0, blend: 0 }])
    const wrongCount = apng.slice()
    // acTL num_frames starts at offset 8 + 8(len) + 4(type) + 8(ihdr chunk total 25?) find 'acTL' safely.
    const text = Buffer.from(wrongCount).toString('latin1')
    const at = text.indexOf('acTL') + 4
    wrongCount[at + 3] = 2
    await expect(parseApng(wrongCount, inflate)).rejects.toThrow('frame count mismatch')
    const interlaced = buildApng(2, 2, [{ x: 0, y: 0, width: 2, height: 2, pixels: Array(4).fill([255, 0, 0, 255]), delayNum: 1, delayDen: 10, dispose: 0, blend: 0 }])
    const ihdr = Buffer.from(interlaced).toString('latin1').indexOf('IHDR') + 4
    interlaced[ihdr + 12] = 1
    await expect(parseApng(interlaced, inflate)).rejects.toThrow('non-interlaced')
    await expect(parseApng(apng, async () => { throw new Error('boom') })).rejects.toThrow('could not be inflated')
  })
})
