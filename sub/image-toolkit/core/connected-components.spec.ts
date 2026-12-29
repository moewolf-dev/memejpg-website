import { describe, expect, it } from 'vitest'

import {
  CONNECTED_COMPONENTS_SEMANTICS,
  DEFAULT_CONNECTED_COMPONENTS_CONFIG,
  MAX_CC_LABELS,
  connectedComponentsPixels,
  normalizeConnectedComponentsConfig,
} from './connected-components'

function rgba(pixels: number[][]): Uint8ClampedArray {
  return new Uint8ClampedArray(pixels.flat())
}
function pixel(data: Uint8ClampedArray, width: number, x: number, y: number): number[] {
  const at = (y * width + x) * 4
  return Array.from(data.subarray(at, at + 4))
}
function grayBox(width: number, height: number, foreground: boolean[]): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4)
  foreground.forEach((on, index) => {
    const at = index * 4
    data[at] = on ? 200 : 50
    data[at + 1] = on ? 200 : 50
    data[at + 2] = on ? 200 : 50
    data[at + 3] = 255
  })
  return data
}
const noYield = { yieldEvery: async () => undefined }
const color = (id: number) => {
  const value = Math.imul(id, 0x9e3779b1) & 0xffffff
  return [value >> 16, (value >> 8) & 255, value & 255, 255]
}

describe('connectedComponentsPixels', () => {
  it('labels stable 4-connected IDs, stats and unique pseudo-color pixels on multiple disjoint regions', async () => {
    // 8x5: single at (0,0), diagonal single at (1,1) (separate), irregular 7-pixel C shape at rows 2-4 / cols 2-4.
    const width = 8
    const height = 5
    const fg = new Array(width * height).fill(false)
    for (const [x, y] of [
      [0, 0], [1, 1],
      [2, 2], [3, 2],
      [2, 3], [4, 3],
      [2, 4], [3, 4], [4, 4],
    ]) fg[y * width + x] = true
    const out = await connectedComponentsPixels(grayBox(width, height, fg), width, height, DEFAULT_CONNECTED_COMPONENTS_CONFIG, noYield)
    expect(out.totalComponents).toBe(3)
    expect(out.foregroundPixels).toBe(9)
    expect(out.threshold).toBe(128)
    expect(out.components).toEqual([
      { id: 1, pixels: 1, left: 0, top: 0, width: 1, height: 1 },
      { id: 2, pixels: 1, left: 1, top: 1, width: 1, height: 1 },
      { id: 3, pixels: 7, left: 2, top: 2, width: 3, height: 3 },
    ])
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const index = y * width + x
        if (!fg[index]) expect(pixel(out.data, width, x, y)).toEqual([0, 0, 0, 0])
        else {
          const id = index === 0 ? 1 : index === width + 1 ? 2 : 3
          expect(pixel(out.data, width, x, y)).toEqual(color(id))
        }
      }
    }
    expect(new Set([color(1), color(2), color(3)].map((c) => c.slice(0, 3).join(','))).size).toBe(3)
    expect(CONNECTED_COMPONENTS_SEMANTICS).toContain('4-connectivity')
  })

  it('handles zero components, single pixels, diagonal non-connectivity and thin bridges', async () => {
    const zero = await connectedComponentsPixels(rgba([
      [255, 0, 0, 0], [0, 0, 0, 255],
      [10, 10, 10, 255], [0, 255, 0, 0],
    ]), 2, 2, DEFAULT_CONNECTED_COMPONENTS_CONFIG, noYield)
    expect(zero.totalComponents).toBe(0)
    expect(zero.foregroundPixels).toBe(0)
    expect(zero.components).toEqual([])
    expect(Array.from(zero.data)).toEqual(new Array(16).fill(0))

    // Single semi-transparent bright pixel: alpha>0 participates fully and renders as an opaque label.
    const single = await connectedComponentsPixels(rgba([[255, 255, 255, 51]]), 1, 1, { threshold: 128 }, noYield)
    expect(single.totalComponents).toBe(1)
    expect(single.foregroundPixels).toBe(1)
    expect(single.components).toEqual([{ id: 1, pixels: 1, left: 0, top: 0, width: 1, height: 1 }])
    expect(pixel(single.data, 1, 0, 0)).toEqual(color(1))

    // Diagonal pair is not 4-connected: two components in row-major ID order.
    const diagonal = await connectedComponentsPixels(grayBox(2, 2, [true, false, false, true]), 2, 2, DEFAULT_CONNECTED_COMPONENTS_CONFIG, noYield)
    expect(diagonal.totalComponents).toBe(2)
    expect(diagonal.components).toEqual([
      { id: 1, pixels: 1, left: 0, top: 0, width: 1, height: 1 },
      { id: 2, pixels: 1, left: 1, top: 1, width: 1, height: 1 },
    ])
    expect(pixel(diagonal.data, 2, 0, 0)).toEqual(color(1))
    expect(pixel(diagonal.data, 2, 1, 1)).toEqual(color(2))

    // Two blocks connected by a 1-pixel-high bridge form one component with the full bounding box.
    const bridgeFg = [
      true, true, false, false, false, true, true,
      true, true, true, true, true, true, true,
      true, true, false, false, false, true, true,
    ]
    const bridge = await connectedComponentsPixels(grayBox(7, 3, bridgeFg), 7, 3, DEFAULT_CONNECTED_COMPONENTS_CONFIG, noYield)
    expect(bridge.totalComponents).toBe(1)
    expect(bridge.foregroundPixels).toBe(15)
    expect(bridge.components).toEqual([{ id: 1, pixels: 15, left: 0, top: 0, width: 7, height: 3 }])
    expect(pixel(bridge.data, 7, 0, 0)).toEqual(color(1))
    expect(pixel(bridge.data, 7, 2, 0)).toEqual([0, 0, 0, 0])
  })

  it('applies explicit rounded Rec.709 threshold and alpha=0/semi-transparent semantics', async () => {
    // Green luma round(182.376)=182; blue luma 18; alpha 0 hidden white excluded; alpha 1 white and alpha 128 gray 50 included at 128.
    const input = rgba([
      [0, 255, 0, 255], [0, 0, 255, 255], [255, 255, 255, 0], [0, 0, 255, 255],
      [0, 0, 255, 255], [50, 50, 50, 128], [255, 255, 255, 1], [200, 200, 200, 255],
    ])
    const at128 = await connectedComponentsPixels(input, 4, 2, { threshold: 128 }, noYield)
    expect(at128.totalComponents).toBe(2)
    expect(at128.foregroundPixels).toBe(3)
    expect(at128.components).toEqual([
      { id: 1, pixels: 1, left: 0, top: 0, width: 1, height: 1 },
      { id: 2, pixels: 2, left: 2, top: 1, width: 2, height: 1 },
    ])
    expect(pixel(at128.data, 4, 0, 0)).toEqual(color(1))
    expect(pixel(at128.data, 4, 1, 0)).toEqual([0, 0, 0, 0])
    expect(pixel(at128.data, 4, 2, 0)).toEqual([0, 0, 0, 0])
    expect(pixel(at128.data, 4, 3, 0)).toEqual([0, 0, 0, 0])
    expect(pixel(at128.data, 4, 0, 1)).toEqual([0, 0, 0, 0])
    expect(pixel(at128.data, 4, 1, 1)).toEqual([0, 0, 0, 0])
    expect(pixel(at128.data, 4, 2, 1)).toEqual(color(2))
    expect(pixel(at128.data, 4, 3, 1)).toEqual(color(2))

    const at200 = await connectedComponentsPixels(input, 4, 2, { threshold: 200 }, noYield)
    expect(at200.totalComponents).toBe(1)
    expect(at200.foregroundPixels).toBe(2)
    expect(at200.components).toEqual([{ id: 1, pixels: 2, left: 2, top: 1, width: 2, height: 1 }])
    expect(pixel(at200.data, 4, 2, 1)).toEqual(color(1))
    expect(pixel(at200.data, 4, 3, 1)).toEqual(color(1))

    // threshold 0 accepts any visible pixel (including black), but still excludes alpha=0.
    const zeroThreshold = await connectedComponentsPixels(rgba([[0, 0, 0, 255], [0, 0, 0, 0]]), 2, 1, { threshold: 0 }, noYield)
    expect(zeroThreshold.totalComponents).toBe(1)
    expect(zeroThreshold.foregroundPixels).toBe(1)

    expect(normalizeConnectedComponentsConfig('bad')).toMatchObject({
      config: { threshold: 128 },
      warnings: [{ field: 'config', reason: 'expected-object' }],
    })
    const normalized = normalizeConnectedComponentsConfig({ threshold: 300 })
    expect(normalized.config).toEqual({ threshold: 255 })
    expect(normalized.warnings).toEqual([{ field: 'threshold', reason: 'clamped-0-255' }])
    expect(normalizeConnectedComponentsConfig({ threshold: 127.6 }).config).toEqual({ threshold: 128 })
    expect(normalizeConnectedComponentsConfig({ threshold: 'x' }).warnings).toEqual([{ field: 'threshold', reason: 'expected-number' }])
  })

  it('enforces limits including the label cap without truncation and supports row yields/cancellation', async () => {
    await expect(connectedComponentsPixels(new Uint8ClampedArray(4), 0, 1, {}, noYield)).rejects.toMatchObject({ code: 'CC-1001' })
    await expect(connectedComponentsPixels(new Uint8ClampedArray(4), 1.5, 1, {}, noYield)).rejects.toMatchObject({ code: 'CC-1001' })
    await expect(connectedComponentsPixels(new Uint8ClampedArray(3), 1, 1, {}, noYield)).rejects.toMatchObject({ code: 'CC-1001' })
    await expect(connectedComponentsPixels(new Uint8ClampedArray(4), 8193, 1, {}, noYield)).rejects.toMatchObject({ code: 'CC-1004' })
    await expect(connectedComponentsPixels(new Uint8ClampedArray(4), 2000, 2001, {}, noYield)).rejects.toMatchObject({ code: 'CC-1004' })

    // Checkerboard 320x320 has 51,200 isolated 4-connected foreground pixels > 50,000 labels -> loud failure, never truncation.
    const w = 320
    const h = 320
    const checker = new Uint8ClampedArray(w * h * 4)
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const at = (y * w + x) * 4
        const on = (x + y) % 2 === 0
        checker[at] = checker[at + 1] = checker[at + 2] = on ? 255 : 0
        checker[at + 3] = 255
      }
    }
    await expect(connectedComponentsPixels(checker, w, h, { threshold: 128 }, noYield)).rejects.toMatchObject({ code: 'CC-1004' })
    expect(MAX_CC_LABELS).toBe(50_000)

    const height = 36
    const input = new Uint8ClampedArray(height * 4).fill(255)
    await expect(connectedComponentsPixels(input, 1, height, {}, { shouldCancel: () => true })).rejects.toMatchObject({ code: 'CC-9001' })
    let yields = 0
    const ok = await connectedComponentsPixels(input, 1, height, {}, { yieldEvery: async () => { yields += 1 } })
    expect(yields).toBe(4)
    expect(ok.totalComponents).toBe(1)
    expect(ok.components[0]).toEqual({ id: 1, pixels: height, left: 0, top: 0, width: 1, height: 36 })

    let yieldsBeforeCancel = 0
    let calls = 0
    await expect(
      connectedComponentsPixels(input, 1, height, {}, {
        shouldCancel: () => { calls += 1; return yieldsBeforeCancel > 0 },
        yieldEvery: async () => { yieldsBeforeCancel += 1 },
      }),
    ).rejects.toMatchObject({ code: 'CC-9001' })
    expect(calls).toBeGreaterThanOrEqual(2)
  })
})
