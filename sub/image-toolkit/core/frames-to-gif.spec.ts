import { describe, expect, it } from 'vitest'

import { parseGif } from './gif'
import {
  DEFAULT_FRAMES_TO_GIF_CONFIG,
  encodeAnimatedGif,
  FRAMES_TO_GIF_SEMANTICS,
  normalizeFramesToGifConfig,
} from './frames-to-gif'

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
})
