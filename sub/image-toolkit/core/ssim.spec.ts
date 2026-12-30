import { describe, expect, it } from 'vitest'

import {
  DEFAULT_SSIM_CONFIG,
  MAX_SSIM_EDGE,
  SSIM_C1,
  SSIM_C2,
  SSIM_SEMANTICS,
  normalizeSsimConfig,
  parseSsimConfig,
  reflect101,
  ssimMapGray,
  ssimPixels,
} from './ssim'

const noYield = { yieldEvery: async () => undefined }

function reflect(index: number, size: number): number {
  if (size === 1) return 0
  let i = index
  while (i < 0 || i >= size) {
    if (i < 0) i = -i
    else i = 2 * (size - 1) - i
  }
  return i
}

/** Independent brute-force reference for the documented SSIM definition. */
function referenceSsim(
  a: Uint8ClampedArray,
  b: Uint8ClampedArray,
  w: number,
  h: number,
  windowSize: number,
  bg: [number, number, number],
) {
  const flatten = (d: Uint8ClampedArray) => {
    const l = new Float64Array(w * h)
    for (let i = 0; i < w * h; i++) {
      const at = i * 4
      const alpha = d[at + 3]
      const c = [0, 1, 2].map((ch) =>
        alpha === 0 ? bg[ch] : alpha === 255 ? d[at + ch] : Math.round((d[at + ch] * alpha + bg[ch] * (255 - alpha)) / 255),
      )
      l[i] = Math.round(0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2])
    }
    return l
  }
  const la = flatten(a)
  const lb = flatten(b)
  const radius = (windowSize - 1) / 2
  const N = windowSize * windowSize
  const map = new Float64Array(w * h)
  let sum = 0
  let min = Infinity
  let max = -Infinity
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0
    for (let ky = 0; ky < windowSize; ky++) for (let kx = 0; kx < windowSize; kx++) {
      const xx = reflect(x + kx - radius, w)
      const yy = reflect(y + ky - radius, h)
      const va = la[yy * w + xx]
      const vb = lb[yy * w + xx]
      sa += va
      sb += vb
      saa += va * va
      sbb += vb * vb
      sab += va * vb
    }
    const ua = sa / N
    const ub = sb / N
    const vya = Math.max(0, saa / N - ua * ua)
    const vyb = Math.max(0, sbb / N - ub * ub)
    const cov = sab / N - ua * ub
    const val = Math.max(-1, Math.min(1, ((2 * ua * ub + SSIM_C1) * (2 * cov + SSIM_C2)) / ((ua * ua + ub * ub + SSIM_C1) * (vya + vyb + SSIM_C2))))
    map[y * w + x] = val
    sum += val
    if (val < min) min = val
    if (val > max) max = val
  }
  return { map, mssim: sum / (w * h), min, max }
}

function constant(w: number, h: number, rgba: number[]): Uint8ClampedArray {
  const out = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) out.set(rgba, i * 4)
  return out
}

describe('SSIM local structural similarity', () => {
  it('matches an independent reference on complex RGBA fixtures with alpha flattening', async () => {
    const w = 6
    const h = 5
    const a = new Uint8ClampedArray(w * h * 4)
    const b = new Uint8ClampedArray(w * h * 4)
    const alphas = [0, 85, 170, 255, 255]
    for (let i = 0; i < w * h; i++) {
      const at = i * 4
      const x = i % w
      const y = (i - x) / w
      a[at] = (x * 37 + y * 19) % 256
      a[at + 1] = (x * 11 + y * 53) % 256
      a[at + 2] = (x * 71 + y * 7) % 256
      a[at + 3] = alphas[(x + y) % alphas.length]
      b[at] = (a[at] + 15) % 256
      b[at + 1] = (a[at + 1] + 240) % 256
      b[at + 2] = (a[at + 2] + 90) % 256
      b[at + 3] = alphas[(x + 2 * y) % alphas.length]
      if (a[at + 3] === 0) a.set([250, 0, 250], at)
    }
    for (const windowSize of [3, 5, 7]) {
      for (const background of ['#ffffff', '#204060', '#000000']) {
        const result = await ssimPixels(a, w, h, b, w, h, { windowSize, background }, noYield)
        const bg = [parseInt(background.slice(1, 3), 16), parseInt(background.slice(3, 5), 16), parseInt(background.slice(5, 7), 16)] as [number, number, number]
        const ref = referenceSsim(a, b, w, h, windowSize, bg)
        expect(result.width).toBe(w)
        expect(result.height).toBe(h)
        expect(result.totalPixels).toBe(w * h)
        expect(result.windowSize).toBe(windowSize)
        expect(result.background).toBe(background)
        expect(result.config).toEqual({ windowSize, background })
        expect(result.mssim).toBeCloseTo(ref.mssim, 12)
        expect(result.min).toBeCloseTo(ref.min, 12)
        expect(result.max).toBeCloseTo(ref.max, 12)
        for (let i = 0; i < w * h; i++) expect(result.map[i]).toBeCloseTo(ref.map[i], 12)
        expect(result.constants).toEqual({ L: 255, K1: 0.01, K2: 0.03, C1: 6.5025, C2: 58.5225 })
        expect(result.operations).toBe(w * h * (windowSize * 12 + 8))
        expect(result.semantics).toBe(SSIM_SEMANTICS)
      }
    }
  })

  it('returns exactly 1 for identical images, including constant/zero-variance images', async () => {
    const flat = constant(8, 7, [77, 77, 77, 255])
    const identical = await ssimPixels(flat, 8, 7, flat.slice(), 8, 7, undefined, noYield)
    expect(identical.mssim).toBeCloseTo(1, 14)
    expect(identical.min).toBeCloseTo(1, 14)
    expect(identical.max).toBeCloseTo(1, 14)
    expect(Array.from(identical.map).every((v) => Math.abs(v - 1) < 1e-12)).toBe(true)
    expect(identical.config).toEqual(DEFAULT_SSIM_CONFIG)

    const structured = new Uint8ClampedArray(9 * 9 * 4)
    for (let i = 0; i < 81; i++) {
      const x = i % 9
      const y = (i - x) / 9
      structured.set([x * 20, y * 25, ((x + y) * 15) % 256, 255], i * 4)
    }
    const self = await ssimPixels(structured, 9, 9, structured.slice(), 9, 9, { windowSize: 5 }, noYield)
    expect(self.mssim).toBeCloseTo(1, 12)
    expect(self.min).toBeGreaterThan(1 - 1e-12)
  })

  it('matches the closed-form SSIM for two different constant images', async () => {
    const a = constant(5, 5, [0, 0, 0, 255])
    const b = constant(5, 5, [255, 255, 255, 255])
    const result = await ssimPixels(a, 5, 5, b, 5, 5, { windowSize: 3 }, noYield)
    const expected = SSIM_C1 / (255 * 255 + SSIM_C1)
    expect(result.mssim).toBeCloseTo(expected, 14)
    expect(result.min).toBeCloseTo(expected, 14)
    expect(result.max).toBeCloseTo(expected, 14)
    expect(expected).toBeCloseTo(0.00009999, 7)
  })

  it('produces localized differences and a negative correlation value for inverted checkerboards', async () => {
    const w = 11
    const h = 9
    const base = constant(w, h, [100, 100, 100, 255])
    const changed = base.slice()
    for (let y = 3; y < 7; y++) for (let x = 3; x < 8; x++) {
      const at = (y * w + x) * 4
      changed.set([220, 220, 220, 255], at)
    }
    const local = await ssimPixels(base, w, h, changed, w, h, { windowSize: 3 }, noYield)
    expect(local.mssim).toBeLessThan(0.999)
    expect(local.min).toBeLessThan(local.mssim)
    expect(local.max).toBeCloseTo(1, 12)
    // Far from the changed block both images are identical constants: map stays 1.
    expect(local.map[0]).toBeCloseTo(1, 14)
    expect(local.map[(h - 1) * w + (w - 1)]).toBeCloseTo(1, 14)
    // Inside the changed block both windows are constant; closed-form mean term
    // (2*100*220 + C1) / (100^2 + 220^2 + C1) = 0.75345..., independent of variance.
    const constantTerm = (2 * 100 * 220 + SSIM_C1) / (100 * 100 + 220 * 220 + SSIM_C1)
    expect(local.map[5 * w + 5]).toBeCloseTo(constantTerm, 12)
    expect(local.map[5 * w + 5]).toBeLessThan(local.max)

    const size = 12
    const checker = new Uint8ClampedArray(size * size * 4)
    const inverse = new Uint8ClampedArray(size * size * 4)
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const v1 = (x + y) % 2 === 0 ? 255 : 0
      const v2 = 255 - v1
      checker.set([v1, v1, v1, 255], (y * size + x) * 4)
      inverse.set([v2, v2, v2, 255], (y * size + x) * 4)
    }
    const neg = await ssimPixels(checker, size, size, inverse, size, size, { windowSize: 3 }, noYield)
    expect(neg.mssim).toBeLessThan(-0.5)
    expect(neg.min).toBeGreaterThanOrEqual(-1)
    expect(neg.min).toBeLessThan(0)
  })

  it('flattens alpha over the configured opaque background and ignores hidden RGB', async () => {
    const clearA = constant(5, 5, [250, 10, 200, 0])
    const clearB = constant(5, 5, [0, 0, 0, 0])
    const hiddenIgnored = await ssimPixels(clearA, 5, 5, clearB, 5, 5, undefined, noYield)
    expect(hiddenIgnored.mssim).toBeCloseTo(1, 14)

    const opaqueWhite = constant(5, 5, [255, 255, 255, 255])
    const whiteBg = await ssimPixels(clearA, 5, 5, opaqueWhite, 5, 5, { background: '#ffffff' }, noYield)
    expect(whiteBg.mssim).toBeCloseTo(1, 14)
    const blackBg = await ssimPixels(clearA, 5, 5, opaqueWhite, 5, 5, { background: '#000000' }, noYield)
    expect(blackBg.mssim).toBeLessThan(0.001)

    // Semi-transparent source matches the precomposited opaque equivalent.
    const semi = constant(4, 4, [200, 100, 50, 128])
    const bg = [20, 40, 60] as [number, number, number]
    const comp = [0, 1, 2].map((c) => Math.round((semi[c] * 128 + bg[c] * 127) / 255))
    const opaque = constant(4, 4, [...comp, 255])
    const semiResult = await ssimPixels(semi, 4, 4, opaque, 4, 4, { background: '#14283c' }, noYield)
    expect(semiResult.mssim).toBeCloseTo(1, 14)
  })

  it('supports small images smaller than the window via reflect-101 borders', async () => {
    expect(reflect101(-1, 3)).toBe(1)
    expect(reflect101(-2, 3)).toBe(2)
    expect(reflect101(3, 3)).toBe(1)
    expect(reflect101(4, 3)).toBe(0)
    expect(reflect101(-1, 1)).toBe(0)
    expect(reflect101(5, 1)).toBe(0)
    expect(reflect101(-1, 2)).toBe(1)
    expect(reflect101(2, 2)).toBe(0)

    for (const [w, h] of [[1, 1], [1, 4], [2, 2], [3, 2]]) {
      const black = constant(w, h, [0, 0, 0, 255])
      const white = constant(w, h, [255, 255, 255, 255])
      const same = await ssimPixels(black, w, h, black.slice(), w, h, { windowSize: 7 }, noYield)
      expect(same.mssim).toBeCloseTo(1, 13)
      const diff = await ssimPixels(black, w, h, white, w, h, { windowSize: 7 }, noYield)
      const expected = SSIM_C1 / (255 * 255 + SSIM_C1)
      expect(diff.mssim).toBeCloseTo(expected, 13)
      expect(diff.map.length).toBe(w * h)
    }
  })

  it('maps SSIM values to opaque visualization gray', () => {
    expect(ssimMapGray(-1)).toBe(0)
    expect(ssimMapGray(-2)).toBe(0)
    expect(ssimMapGray(0)).toBe(128)
    expect(ssimMapGray(1)).toBe(255)
    expect(ssimMapGray(2)).toBe(255)
    expect(ssimMapGray(-0.5)).toBe(64)
    expect(ssimMapGray(0.5)).toBe(191)
  })

  it('normalizes API patches and strictly rejects invalid config', () => {
    expect(normalizeSsimConfig(undefined)).toEqual({ config: DEFAULT_SSIM_CONFIG, warnings: [] })
    expect(DEFAULT_SSIM_CONFIG).toEqual({ windowSize: 7, background: '#ffffff' })
    expect(normalizeSsimConfig('bad')).toMatchObject({ warnings: [{ field: 'config', reason: 'expected-object' }] })
    expect(normalizeSsimConfig({ windowSize: '9', background: 'ABCDEF' })).toEqual({
      config: { windowSize: 9, background: '#abcdef' },
      warnings: [],
    })
    for (const bad of [2, 4, 16, 1.5, 'x']) {
      expect(normalizeSsimConfig({ windowSize: bad }).warnings[0]?.field).toBe('windowSize')
    }
    expect(normalizeSsimConfig({ background: 'white' }).warnings[0]?.field).toBe('background')
    expect(parseSsimConfig(undefined)).toEqual(DEFAULT_SSIM_CONFIG)
    expect(parseSsimConfig({ windowSize: 3 })).toEqual({ windowSize: 3, background: '#ffffff' })
    expect(() => parseSsimConfig([])).toThrow()
    expect(() => parseSsimConfig({ windowSize: 8 })).toThrow()
    expect(() => parseSsimConfig({ windowSize: 17 })).toThrow()
    expect(() => parseSsimConfig({ background: '#12' })).toThrow()
  })

  it('rejects size mismatch, invalid inputs, limits and cancellation', async () => {
    const a = constant(3, 3, [0, 0, 0, 255])
    const b = constant(3, 3, [255, 255, 255, 255])
    await expect(ssimPixels(a, 3, 3, constant(4, 3, [0, 0, 0, 255]), 4, 3, undefined, noYield)).rejects.toMatchObject({ code: 'SSIM-1005' })
    await expect(ssimPixels(a, 3, 3, constant(3, 4, [0, 0, 0, 255]), 3, 4, undefined, noYield)).rejects.toMatchObject({ code: 'SSIM-1005' })
    await expect(ssimPixels(new Uint8ClampedArray(3), 0, 1, new Uint8ClampedArray(3), 0, 1, undefined, noYield)).rejects.toMatchObject({ code: 'SSIM-1001' })
    await expect(ssimPixels(new Uint8ClampedArray(4), 2, 2, a, 2, 2, undefined, noYield)).rejects.toMatchObject({ code: 'SSIM-1001' })
    await expect(ssimPixels(a, 3, 3, b, 3, 3, { windowSize: 4 }, noYield)).rejects.toMatchObject({ code: 'SSIM-1001' })
    await expect(ssimPixels(new Uint8ClampedArray(4), MAX_SSIM_EDGE + 1, 1, new Uint8ClampedArray(4), MAX_SSIM_EDGE + 1, 1, undefined, noYield)).rejects.toMatchObject({ code: 'SSIM-1004' })
    await expect(ssimPixels(new Uint8ClampedArray(4), 1001, 1000, new Uint8ClampedArray(4), 1001, 1000, undefined, noYield)).rejects.toMatchObject({ code: 'SSIM-1004' })
    await expect(ssimPixels(a, 3, 3, b, 3, 3, undefined, { ...noYield, shouldCancel: () => true })).rejects.toMatchObject({ code: 'SSIM-9001' })

    const big = constant(512, 512, [100, 120, 140, 255])
    let yields = 0
    let cancel = false
    await expect(
      ssimPixels(big, 512, 512, big.slice(), 512, 512, { windowSize: 15 }, {
        yieldEvery: async () => {
          yields += 1
          if (yields >= 2) cancel = true
        },
        shouldCancel: () => cancel,
      }),
    ).rejects.toMatchObject({ code: 'SSIM-9001' })
    expect(yields).toBeGreaterThanOrEqual(2)
  })
})
