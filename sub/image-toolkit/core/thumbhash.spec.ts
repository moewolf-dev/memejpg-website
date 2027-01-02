import { describe, expect, it } from 'vitest'

import {
  base64ToBytes,
  bytesToBase64,
  processThumbHashRgba,
  resizeRgbaForThumbHash,
  rgbaToThumbHash,
  THUMBHASH_SEMANTICS,
  thumbHashFromBase64,
  thumbHashToApproximateAspectRatio,
  thumbHashToAverageRGBA,
  thumbHashToBase64,
  thumbHashToRGBA,
} from './thumbhash'

function expectCode(run: () => unknown, code: string): void {
  let caught: unknown
  try {
    run()
  } catch (error) {
    caught = error
  }
  expect((caught as { code?: string } | undefined)?.code).toBe(code)
}


function makeImage(width: number, height: number, paint: (x: number, y: number) => [number, number, number, number]): Uint8Array {
  const data = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) data.set(paint(x, y), (y * width + x) * 4)
  }
  return data
}

const solidRed = makeImage(4, 3, () => [255, 0, 0, 255])
const gradient8 = makeImage(8, 8, (x, y) => [Math.round((x * 255) / 7), Math.round((y * 255) / 7), 128, 255])
const alpha4x3 = makeImage(4, 3, (x, y) => {
  if (x === 0 && y === 0) return [10, 20, 30, 0]
  if (x === 1) return [200, 100, 50, 128]
  return [0, 0, 255, 255]
})
const landscape10x4 = makeImage(10, 4, (x, y) => [(x * 25) % 256, (y * 60) % 256, 128, 255])
const portrait4x10 = makeImage(4, 10, (x, y) => [(x * 60) % 256, (y * 25) % 256, 200, 255])
const alphaZero4x3 = makeImage(4, 3, (x, y) => {
  if (x === 0 && y === 0) return [10, 20, 30, 0]
  if (x === 1 && y === 0) return [200, 100, 50, 255]
  return [0, 0, 255, 255]
})

describe('thumbhash core', () => {
  it('matches official evanw/thumbhash 0.1.1 byte and Base64 vectors including alpha', () => {
    const vectors = [
      { name: 'solid-red-4x3', width: 4, height: 3, data: solidRed, base64: '1fsDBYBoZkyIh4hzh5iIgFh7gLUH', hex: 'd5fb03058068664c8887887387988880587b80b507', preview: [32, 23], aspect: 1.4, hasAlpha: false },
      { name: 'gradient-8x8', width: 8, height: 8, data: gradient8, base64: '4AcKPx5wh3eAiHeHiHiIiHd3Bwh3cI8I', hex: 'e0070a3f1e70877780887787887888887777070877708f08', preview: [32, 32], aspect: 1, hasAlpha: false },
      { name: 'alpha-4x3', width: 4, height: 3, data: alpha4x3, base64: '1hGCRIQsK3CIiIiI2ICIDYgI2TdDVmV4Cg==', hex: 'd6118244842c2b7088888888d880880d8808d937435665780a', preview: [32, 26], aspect: 1.25, hasAlpha: true },
      { name: 'landscape-10x4', width: 10, height: 4, data: landscape10x4, base64: 'GycKM5hwd4dweHh4gIAH94g=', hex: '1b270a339870778770787878808007f788', preview: [32, 14], aspect: 7 / 3, hasAlpha: false },
      { name: 'portrait-4x10', width: 4, height: 10, data: portrait4x10, base64: '4dQJMxhwcHiId3eHgHAH94c=', hex: 'e1d409331870707888777787807007f787', preview: [14, 32], aspect: 3 / 7, hasAlpha: false },
      { name: 'alpha-zero-4x3', width: 4, height: 3, data: alphaZero4x3, base64: 'FhGCPIQeK3C/E5yFuPLLK78MQgcxNVR4DA==', hex: '1611823c841e2b70bf139c85b8f2cb2bbf0c4207313554780c', preview: [32, 26], aspect: 1.25, hasAlpha: true },
    ] as const
    for (const vector of vectors) {
      const hash = rgbaToThumbHash(vector.width, vector.height, vector.data)
      expect(Buffer.from(hash).toString('hex'), vector.name).toBe(vector.hex)
      expect(thumbHashToBase64(hash), vector.name).toBe(vector.base64)
      expect(bytesToBase64(hash)).toBe(vector.base64)
      expect(Array.from(base64ToBytes(vector.base64))).toEqual(Array.from(hash))
      expect(Array.from(thumbHashFromBase64(vector.base64))).toEqual(Array.from(hash))
      expect(((hash[2] & 0x80) !== 0), `${vector.name} alpha flag`).toBe(vector.hasAlpha)
      const decoded = thumbHashToRGBA(hash)
      expect([decoded.w, decoded.h], `${vector.name} preview`).toEqual(vector.preview)
      expect(thumbHashToApproximateAspectRatio(hash), `${vector.name} aspect`).toBeCloseTo(vector.aspect, 12)
    }
  })

  it('decodes official vectors to the same average and preview pixels', () => {
    const redHash = thumbHashFromBase64('1fsDBYBoZkyIh4hzh5iIgFh7gLUH')
    const redAvg = thumbHashToAverageRGBA(redHash)
    expect(redAvg.r).toBeCloseTo(0.9973544973544973, 12)
    expect(redAvg.g).toBeCloseTo(0, 12)
    expect(redAvg.b).toBeCloseTo(0.005291005291005291, 12)
    expect(redAvg.a).toBe(1)
    const red = thumbHashToRGBA(redHash)
    expect(Array.from(red.rgba.slice(0, 4))).toEqual([254, 0, 1, 255])
    expect(Array.from(red.rgba.slice(-4))).toEqual([254, 0, 1, 255])

    const gradientHash = thumbHashFromBase64('4AcKPx5wh3eAiHeHiHiIiHd3Bwh3cI8I')
    const gradientAvg = thumbHashToAverageRGBA(gradientHash)
    expect(gradientAvg.r).toBeCloseTo(0.5105820105820105, 12)
    expect(gradientAvg.g).toBeCloseTo(0.49470899470899465, 12)
    expect(gradientAvg.b).toBeCloseTo(0.5185185185185185, 12)
    expect(gradientAvg.a).toBe(1)
    const gradient = thumbHashToRGBA(gradientHash)
    expect(Array.from(gradient.rgba.slice(0, 4))).toEqual([18, 4, 162, 255])
    expect(Array.from(gradient.rgba.slice(-4))).toEqual([253, 238, 113, 255])

    const alphaHash = thumbHashFromBase64('1hGCRIQsK3CIiIiI2ICIDYgI2TdDVmV4Cg==')
    const alphaAvg = thumbHashToAverageRGBA(alphaHash)
    expect(alphaAvg.r).toBeCloseTo(0.11375661375661372, 12)
    expect(alphaAvg.g).toBeCloseTo(0.06613756613756605, 12)
    expect(alphaAvg.b).toBeCloseTo(0.8677248677248677, 12)
    expect(alphaAvg.a).toBeCloseTo(0.8, 12)
    const alpha = thumbHashToRGBA(alphaHash)
    expect([alpha.w, alpha.h]).toEqual([32, 26])
    expect(Array.from(alpha.rgba.slice(0, 4))).toEqual([26, 15, 224, 31])
    expect(Array.from(alpha.rgba.slice(-4))).toEqual([0, 0, 255, 249])

    const landscapeHash = thumbHashFromBase64('GycKM5hwd4dweHh4gIAH94g=')
    const landscape = thumbHashToRGBA(landscapeHash)
    expect([landscape.w, landscape.h]).toEqual([32, 14])
    expect(Array.from(landscape.rgba.slice(0, 4))).toEqual([0, 0, 131, 255])
    expect(Array.from(landscape.rgba.slice(-4))).toEqual([208, 179, 97, 255])

    const portraitHash = thumbHashFromBase64('4dQJMxhwcHiId3eHgHAH94c=')
    const portrait = thumbHashToRGBA(portraitHash)
    expect([portrait.w, portrait.h]).toEqual([14, 32])
    expect(portrait.rgba.length).toBe(14 * 32 * 4)
    expect(portrait.rgba.some((value) => value > 0)).toBe(true)

    const alphaZeroHash = thumbHashFromBase64('FhGCPIQeK3C/E5yFuPLLK78MQgcxNVR4DA==')
    const alphaZeroAvg = thumbHashToAverageRGBA(alphaZeroHash)
    expect(alphaZeroAvg.r).toBeCloseTo(0.08201058201058198, 12)
    expect(alphaZeroAvg.g).toBeCloseTo(0.034391534391534306, 12)
    expect(alphaZeroAvg.b).toBeCloseTo(0.9312169312169312, 12)
    expect(alphaZeroAvg.a).toBeCloseTo(0.9333333333333333, 12)
    const alphaZero = thumbHashToRGBA(alphaZeroHash)
    expect(Array.from(alphaZero.rgba.slice(0, 4))).toEqual([81, 32, 152, 39])
    expect(Array.from(alphaZero.rgba.slice(-4))).toEqual([0, 0, 255, 255])
  })

  it('resizes inputs to at most 100px with premultiplied-alpha area averaging and never upscales', () => {
    const small = makeImage(4, 3, (x, y) => [x * 20, y * 30, 40, 200])
    const unchanged = resizeRgbaForThumbHash(small, 4, 3)
    expect([unchanged.width, unchanged.height]).toEqual([4, 3])
    expect(Array.from(unchanged.data)).toEqual(Array.from(small))

    const uniform = makeImage(200, 10, () => [200, 100, 50, 128])
    const resized = resizeRgbaForThumbHash(uniform, 200, 10)
    expect([resized.width, resized.height]).toEqual([100, 5])
    expect(Array.from(resized.data.slice(0, 4))).toEqual([200, 100, 50, 128])
    expect(Array.from(resized.data.slice(-4))).toEqual([200, 100, 50, 128])

    const split = makeImage(200, 10, (x) => (x < 100 ? [255, 0, 0, 0] : [0, 0, 255, 255]))
    const splitResized = resizeRgbaForThumbHash(split, 200, 10)
    expect([splitResized.width, splitResized.height]).toEqual([100, 5])
    expect(Array.from(splitResized.data.slice(0, 4))).toEqual([0, 0, 0, 0])
    expect(Array.from(splitResized.data.slice(49 * 4, 50 * 4))).toEqual([0, 0, 0, 0])
    expect(Array.from(splitResized.data.slice(50 * 4, 51 * 4))).toEqual([0, 0, 255, 255])
    expect(Array.from(splitResized.data.slice(-4))).toEqual([0, 0, 255, 255])

    const odd = makeImage(101, 7, () => [10, 20, 30, 255])
    const oddResized = resizeRgbaForThumbHash(odd, 101, 7)
    expect([oddResized.width, oddResized.height]).toEqual([100, 7])
  })

  it('produces encode/decode preview reports and validates Base64 or malformed hashes strictly', () => {
    const result = processThumbHashRgba(alpha4x3, 4, 3)
    expect(result.report).toMatchObject({
      width: 4,
      height: 3,
      sampleWidth: 4,
      sampleHeight: 3,
      previewWidth: 32,
      previewHeight: 26,
      hashBytes: 25,
      hashBase64: '1hGCRIQsK3CIiIiI2ICIDYgI2TdDVmV4Cg==',
      hashHex: 'd6118244842c2b7088888888d880880d8808d937435665780a',
      hasAlpha: true,
      approximateAspectRatio: 1.25,
      semantics: THUMBHASH_SEMANTICS,
    })
    expect(result.report.average.r).toBeCloseTo(0.11375661375661372, 12)
    expect(result.report.operations).toBeLessThanOrEqual(128_000_000)
    expect(Array.from(result.preview.rgba)).toEqual(Array.from(thumbHashToRGBA(result.hash).rgba))

    const scaled = processThumbHashRgba(makeImage(200, 10, () => [12, 34, 56, 255]), 200, 10)
    expect(scaled.report).toMatchObject({ width: 200, height: 10, sampleWidth: 100, sampleHeight: 5, hasAlpha: false })
    expect(scaled.preview.w).toBe(32)
    expect(scaled.preview.h).toBe(5)

    for (const bad of ['', 'not base64!', '1fsDBYBoZkyIh4hzh5iIgFh7gLU', '1hGCRIQsK3CIiIiI2ICIDYgI2TdDVmV4Cg=', 'AAAAAAAAAAAAAAAAAAAAAAAA']) {
      expectCode(() => thumbHashFromBase64(bad), 'THASH-1002')
    }
    expectCode(() => base64ToBytes('abc'), 'THASH-1002')
    expectCode(() => thumbHashFromBase64('AAAA'), 'THASH-1002')
    expectCode(() => thumbHashFromBase64(bytesToBase64(new Uint8Array(40))), 'THASH-1002')
    const valid = thumbHashFromBase64('1fsDBYBoZkyIh4hzh5iIgFh7gLUH')
    expectCode(() => thumbHashFromBase64(`${thumbHashToBase64(valid)}AAAA`), 'THASH-1002')
    expectCode(() => thumbHashToRGBA('not-bytes' as unknown as Uint8Array), 'THASH-1001')
    expectCode(() => rgbaToThumbHash(101, 1, new Uint8Array(101 * 4)), 'THASH-1002')
    expectCode(() => rgbaToThumbHash(1, 1, new Uint8Array(3)), 'THASH-1002')
  })

  it('enforces size/byte limits and supports cancellation', () => {
    const pixel = Uint8Array.from([1, 2, 3, 255])
    expectCode(() => processThumbHashRgba(pixel, 0, 1), 'THASH-1002')
    expectCode(() => processThumbHashRgba(new Uint8Array(3), 1, 1), 'THASH-1002')
    expectCode(() => processThumbHashRgba(new Uint8Array(1), 4097, 1), 'THASH-1004')
    expectCode(() => processThumbHashRgba(new Uint8Array(1), 2048, 2000), 'THASH-1004')
    expectCode(() => resizeRgbaForThumbHash(new Uint8Array(1), 4097, 1), 'THASH-1004')
    expectCode(() => processThumbHashRgba(alpha4x3, 4, 3, { shouldCancel: () => true }), 'THASH-9001')
    let calls = 0
    expectCode(() => processThumbHashRgba(alpha4x3, 4, 3, { shouldCancel: () => (calls += 1) >= 2 }), 'THASH-9001')
  })
})
