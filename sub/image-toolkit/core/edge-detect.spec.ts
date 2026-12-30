import { describe, expect, it } from 'vitest'

import {
  DEFAULT_EDGE_CONFIG,
  EDGE_GAUSSIAN_KERNEL,
  EDGE_SEMANTICS,
  MAX_EDGE_EDGE,
  MAX_EDGE_PIXELS,
  edgeDetectPixels,
  normalizeEdgeConfig,
  parseEdgeConfig,
} from './edge-detect'

const noYield = { yieldEvery: async () => undefined }

/** Straightforward independent reference (direct loops, brute-force hysteresis BFS). */
async function referenceEdge(data: Uint8ClampedArray | Uint8Array, w: number, h: number, low: number, high: number) {
  const total = w * h
  const g = new Int32Array(total)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const at = (y * w + x) * 4
    if (data[at + 3] === 0) continue
    g[y * w + x] = Math.max(0, Math.min(255, Math.round(0.2126 * data[at] + 0.7152 * data[at + 1] + 0.0722 * data[at + 2])))
  }
  const clamp = (v: number, n: number) => Math.max(0, Math.min(n - 1, v))
  const hsum = new Int32Array(total)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0
    for (let k = -3; k <= 3; k++) s += EDGE_GAUSSIAN_KERNEL[k + 3] * g[y * w + clamp(x + k, w)]
    hsum[y * w + x] = s
  }
  const vsum = new Int32Array(total)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0
    for (let k = -3; k <= 3; k++) s += EDGE_GAUSSIAN_KERNEL[k + 3] * hsum[clamp(y + k, h) * w + x]
    vsum[y * w + x] = s
  }
  const mag = new Float64Array(total)
  const gxArr = new Float64Array(total)
  const gyArr = new Float64Array(total)
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const p = (xx: number, yy: number) => vsum[yy * w + xx]
    const gx = p(x + 1, y - 1) + 2 * p(x + 1, y) + p(x + 1, y + 1) - p(x - 1, y - 1) - 2 * p(x - 1, y) - p(x - 1, y + 1)
    const gy = p(x - 1, y + 1) + 2 * p(x, y + 1) + p(x + 1, y + 1) - p(x - 1, y - 1) - 2 * p(x, y - 1) - p(x + 1, y - 1)
    gxArr[y * w + x] = gx
    gyArr[y * w + x] = gy
    mag[y * w + x] = Math.hypot(gx, gy) / 16384
  }
  const state = new Int32Array(total) // 0 none, 1 weak, 2 candidate strong, 3 final edge
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x
    const m = mag[i]
    if (m <= 0) continue
    const ax = Math.abs(gxArr[i])
    const ay = Math.abs(gyArr[i])
    let n1: number
    let n2: number
    if (ay * 2 <= ax) {
      n1 = mag[i - 1]
      n2 = mag[i + 1]
    } else if (ax * 2 <= ay) {
      n1 = mag[i - w]
      n2 = mag[i + w]
    } else if (gxArr[i] * gyArr[i] >= 0) {
      n1 = mag[i - w - 1]
      n2 = mag[i + w + 1]
    } else {
      n1 = mag[i - w + 1]
      n2 = mag[i + w - 1]
    }
    if (m >= n1 && m >= n2) {
      if (m >= high * 16384) state[i] = 2
      else if (m >= low * 16384) state[i] = 1
    }
  }
  const queue: number[] = []
  for (let i = 0; i < total; i++) if (state[i] === 2) { state[i] = 3; queue.push(i) }
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head]
    const x = i % w
    const y = (i - x) / w
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue
      const nx = x + dx
      const ny = y + dy
      if (nx < 1 || nx > w - 2 || ny < 1 || ny > h - 2) continue
      const j = ny * w + nx
      if (state[j] === 1) { state[j] = 3; queue.push(j) }
    }
  }
  const out = new Uint8ClampedArray(total * 4)
  let count = 0
  for (let i = 0; i < total; i++) {
    out[i * 4 + 3] = 255
    if (state[i] === 3) {
      out[i * 4] = 255
      out[i * 4 + 1] = 255
      out[i * 4 + 2] = 255
      count++
    }
  }
  return { out, count }
}

function lcg(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s
  }
}

describe('Canny-style edge detector', () => {
  it('matches an independent reference on a complex RGBA fixture including transparent hidden RGB', async () => {
    const w = 13
    const h = 11
    const rnd = lcg(0xc0ffee)
    const data = new Uint8ClampedArray(w * h * 4)
    for (let i = 0; i < w * h; i++) {
      const at = i * 4
      const x = i % w
      const y = (i - x) / w
      const alphaChoices = [0, 128, 255, 255, 255]
      data[at + 3] = alphaChoices[rnd() % alphaChoices.length]
      if (x >= 4 && x <= 8 && y >= 2 && y <= 7) {
        data[at] = 20
        data[at + 1] = 30
        data[at + 2] = 40
      } else {
        data[at] = rnd() & 255
        data[at + 1] = rnd() & 255
        data[at + 2] = rnd() & 255
      }
      if (data[at + 3] === 0) {
        data[at] = 250
        data[at + 1] = 7
        data[at + 2] = 199
      }
    }
    const cfg = { lowThreshold: 40, highThreshold: 85 }
    const result = await edgeDetectPixels(data, w, h, cfg, noYield)
    const ref = await referenceEdge(data, w, h, cfg.lowThreshold, cfg.highThreshold)
    expect(Array.from(result.data)).toEqual(Array.from(ref.out))
    expect(result.edgePixels).toBe(ref.count)
    expect(result.config).toEqual(cfg)
    expect(result.totalPixels).toBe(w * h)
    expect(result.operations).toBe(w * h * 32)
    expect(result.semantics).toBe(EDGE_SEMANTICS)
    expect(result.width).toBe(w)
    expect(result.height).toBe(h)
    // Output must be opaque 0/255 grayscale only.
    for (let i = 0; i < w * h; i++) {
      const r = result.data[i * 4]
      const g = result.data[i * 4 + 1]
      const b = result.data[i * 4 + 2]
      expect(result.data[i * 4 + 3]).toBe(255)
      expect(r === 0 || r === 255).toBe(true)
      expect(g).toBe(r)
      expect(b).toBe(r)
    }
  })

  it('never reads hidden RGB of alpha=0 pixels', async () => {
    const w = 12
    const h = 12
    const make = (hidden: number) => {
      const d = new Uint8ClampedArray(w * h * 4)
      for (let i = 0; i < w * h; i++) {
        const at = i * 4
        const x = i % w
        if (x >= 4 && x < 8) {
          d[at] = d[at + 1] = d[at + 2] = 255
          d[at + 3] = 255
        } else {
          d[at] = hidden
          d[at + 1] = hidden
          d[at + 2] = hidden
          d[at + 3] = 0
        }
      }
      return d
    }
    const a = await edgeDetectPixels(make(0), w, h, { lowThreshold: 20, highThreshold: 60 }, noYield)
    const b = await edgeDetectPixels(make(255), w, h, { lowThreshold: 20, highThreshold: 60 }, noYield)
    expect(a.edgePixels).toBeGreaterThan(0)
    expect(Array.from(a.data)).toEqual(Array.from(b.data))
    expect(a.edgePixels).toBe(b.edgePixels)
  })

  it('handles flat fields, threshold ordering, small images and borders', async () => {
    const flat = new Uint8ClampedArray(9 * 9 * 4).fill(123)
    const r = await edgeDetectPixels(flat, 9, 9, undefined, noYield)
    expect(r.edgePixels).toBe(0)
    expect(r.config).toEqual(DEFAULT_EDGE_CONFIG)
    expect(r.data.every((v, i) => (i % 4 === 3 ? v === 255 : v === 0))).toBe(true)

    const small = new Uint8ClampedArray(2 * 5 * 4).fill(255)
    const s = await edgeDetectPixels(small, 2, 5, { lowThreshold: 0, highThreshold: 0 }, noYield)
    expect(s.edgePixels).toBe(0)
    expect(Array.from(s.data)).toEqual(Array.from(new Uint8ClampedArray(2 * 5 * 4).fill(255).map((_, i) => (i % 4 === 3 ? 255 : 0))))

    const step = new Uint8ClampedArray(9 * 9 * 4)
    for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) {
      const v = x >= 4 ? 255 : 0
      const at = (y * 9 + x) * 4
      step[at] = v
      step[at + 1] = v
      step[at + 2] = v
      step[at + 3] = 255
    }
    const high = await edgeDetectPixels(step, 9, 9, { lowThreshold: 200, highThreshold: 200 }, noYield)
    expect(high.edgePixels).toBe(0)
    const low = await edgeDetectPixels(step, 9, 9, { lowThreshold: 20, highThreshold: 60 }, noYield)
    expect(low.edgePixels).toBeGreaterThan(0)
    // Outer border is always background; vertical interior edge is present.
    for (let y = 0; y < 9; y++) expect(low.data[(y * 9) * 4]).toBe(0)
    // Two columns tie under NMS (ties kept) across the 7 interior rows.
    expect(low.edgePixels).toBe(14)
  })

  it('normalizes patches with warnings and strictly validates config', () => {
    expect(normalizeEdgeConfig(undefined)).toEqual({ config: DEFAULT_EDGE_CONFIG, warnings: [] })
    expect(normalizeEdgeConfig('bad')).toMatchObject({ warnings: [{ field: 'config', reason: 'expected-object' }] })
    expect(normalizeEdgeConfig({ lowThreshold: '12', highThreshold: 40 })).toEqual({
      config: { lowThreshold: 12, highThreshold: 40 },
      warnings: [],
    })
    for (const bad of [1.5, -1, 256, Number.NaN, 'x']) {
      expect(normalizeEdgeConfig({ lowThreshold: bad }).warnings).toContainEqual({
        field: 'lowThreshold',
        reason: 'expected-integer-0-255',
      })
    }
    expect(normalizeEdgeConfig({ lowThreshold: 200, highThreshold: 100 })).toEqual({
      config: DEFAULT_EDGE_CONFIG,
      warnings: [{ field: 'thresholdRange', reason: 'expected-low-lte-high' }],
    })
    expect(normalizeEdgeConfig({ lowThreshold: 100, highThreshold: 100 })).toEqual({
      config: { lowThreshold: 100, highThreshold: 100 },
      warnings: [],
    })
    expect(parseEdgeConfig(undefined)).toEqual(DEFAULT_EDGE_CONFIG)
    expect(() => parseEdgeConfig([])).toThrowError(/EDGE-1001|config must be an object/)
    expect(() => parseEdgeConfig({ lowThreshold: 1.2 })).toThrow()
    expect(() => parseEdgeConfig({ highThreshold: 300 })).toThrow()
    expect(() => parseEdgeConfig({ lowThreshold: 10, highThreshold: 9 })).toThrow()
  })

  it('enforces pixel/edge/operation limits and input validation', async () => {
    await expect(edgeDetectPixels(new Uint8ClampedArray(4), 0, 1, undefined, noYield)).rejects.toMatchObject({ code: 'EDGE-1001' })
    await expect(edgeDetectPixels(new Uint8ClampedArray(4), 1.5, 2, undefined, noYield)).rejects.toMatchObject({ code: 'EDGE-1001' })
    await expect(edgeDetectPixels(new Uint8ClampedArray(4), 2, 2, undefined, noYield)).rejects.toMatchObject({ code: 'EDGE-1001' })
    await expect(edgeDetectPixels(new Uint8ClampedArray(4), MAX_EDGE_EDGE + 1, 1, undefined, noYield)).rejects.toMatchObject({ code: 'EDGE-1004' })
    await expect(edgeDetectPixels(new Uint8ClampedArray(4), 2000, 2001, undefined, noYield)).rejects.toMatchObject({ code: 'EDGE-1004' })
    expect(MAX_EDGE_EDGE).toBe(4096)
    expect(MAX_EDGE_PIXELS).toBe(4_000_000)
    // Thresholds are validated before scanning.
    await expect(edgeDetectPixels(new Uint8ClampedArray(4 * 3 * 3), 3, 3, { lowThreshold: 90, highThreshold: 10 }, noYield)).rejects.toMatchObject({ code: 'EDGE-1001' })
  })

  it('yields and cancels with EDGE-9001 before and during processing', async () => {
    const data = new Uint8ClampedArray(64 * 64 * 4).fill(120)
    await expect(edgeDetectPixels(data, 64, 64, undefined, { ...noYield, shouldCancel: () => true })).rejects.toMatchObject({ code: 'EDGE-9001' })

    let yields = 0
    let sawCancel = false
    await expect(
      edgeDetectPixels(data, 64, 64, undefined, {
        yieldEvery: async () => {
          yields += 1
        },
        shouldCancel: () => {
          if (yields >= 3) sawCancel = true
          return sawCancel
        },
      }),
    ).rejects.toMatchObject({ code: 'EDGE-9001' })
    expect(yields).toBeGreaterThanOrEqual(3)
    expect(sawCancel).toBe(true)
  })
})
