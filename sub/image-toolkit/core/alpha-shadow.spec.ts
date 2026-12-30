import { describe, expect, it } from 'vitest'

import {
  DEFAULT_SHADOW_CONFIG,
  MAX_SHADOW_BLUR_RADIUS,
  MAX_SHADOW_OFFSET,
  MAX_SHADOW_OUTPUT_EDGE,
  SHADOW_SEMANTICS,
  alphaShadowPixels,
  normalizeShadowConfig,
  parseShadowConfig,
  shadowCanvasBounds,
} from './alpha-shadow'

const noYield = { yieldEvery: async () => undefined }

function px(data: Uint8ClampedArray, width: number, x: number, y: number): number[] {
  const at = (y * width + x) * 4
  return Array.from(data.subarray(at, at + 4))
}

function image(list: number[][]): Uint8ClampedArray {
  return new Uint8ClampedArray(list.flat())
}

describe('alpha-derived drop shadow', () => {
  it('computes expanded canvas bounds for signed offsets and blur radius', () => {
    const config = { color: '#000000', opacity: 40, offsetX: 3, offsetY: -2, blurRadius: 1 }
    expect(shadowCanvasBounds(2, 2, config)).toEqual({ left: 0, top: -3, right: 5, bottom: 1, outWidth: 6, outHeight: 5 })
    expect(shadowCanvasBounds(2, 2, { ...config, offsetX: -4 })).toEqual({ left: -5, top: -3, right: 1, bottom: 1, outWidth: 7, outHeight: 5 })
    expect(shadowCanvasBounds(2, 2, { ...config, offsetX: -1, offsetY: 1, blurRadius: 0 })).toEqual({
      left: -1, top: 0, right: 1, bottom: 2, outWidth: 3, outHeight: 3,
    })
    expect(shadowCanvasBounds(2, 2, { ...config, offsetX: 0, offsetY: 0, blurRadius: 4 })).toEqual({
      left: -4, top: -4, right: 5, bottom: 5, outWidth: 10, outHeight: 10,
    })
  })

  it('puts a hard shadow at signed offsets with radius 0 and preserves the original on top', async () => {
    const source = image([[10, 20, 30, 255]])
    const right = await alphaShadowPixels(source, 1, 1, { color: '#ff0000', opacity: 50, offsetX: 1, offsetY: 0, blurRadius: 0 }, noYield)
    expect(right).toMatchObject({
      width: 2,
      height: 1,
      sourceWidth: 1,
      sourceHeight: 1,
      padding: { left: 0, top: 0, right: 1, bottom: 0 },
      kernelRadius: 0,
      kernelLength: 1,
      totalPixels: 2,
      sourcePixels: 1,
      visibleSourcePixels: 1,
      shadowPixels: 1,
      config: { color: '#ff0000', opacity: 50, offsetX: 1, offsetY: 0, blurRadius: 0 },
      semantics: SHADOW_SEMANTICS,
    })
    // round(255*50/100) = round(127.5) = 128
    expect(px(right.data, 2, 0, 0)).toEqual([10, 20, 30, 255])
    expect(px(right.data, 2, 1, 0)).toEqual([255, 0, 0, 128])

    const leftUp = await alphaShadowPixels(source, 1, 1, { color: '#00ff00', opacity: 100, offsetX: -1, offsetY: -1, blurRadius: 0 }, noYield)
    expect(leftUp).toMatchObject({
      width: 2,
      height: 2,
      padding: { left: 1, top: 1, right: 0, bottom: 0 },
      shadowPixels: 1,
      operations: 1 + 4 * 12,
    })
    expect(px(leftUp.data, 2, 1, 1)).toEqual([10, 20, 30, 255])
    expect(px(leftUp.data, 2, 0, 0)).toEqual([0, 255, 0, 255])
    expect(px(leftUp.data, 2, 1, 0)).toEqual([0, 0, 0, 0])
    expect(px(leftUp.data, 2, 0, 1)).toEqual([0, 0, 0, 0])
  })

  it('uses an exact separable Pascal/binomial blur with zero outside and expands canvas', async () => {
    const source = image([[10, 20, 30, 255]])
    const result = await alphaShadowPixels(source, 1, 1, { color: '#ff0000', opacity: 100, offsetX: 0, offsetY: 0, blurRadius: 1 }, noYield)
    expect(result).toMatchObject({
      width: 3,
      height: 3,
      padding: { left: 1, top: 1, right: 1, bottom: 1 },
      kernelRadius: 1,
      kernelLength: 3,
      totalPixels: 9,
      shadowPixels: 9,
      operations: 1 + 9 * (4 * 3 + 8),
    })
    // Center source over shadow: original opaque (10,20,30,255).
    expect(px(result.data, 3, 1, 1)).toEqual([10, 20, 30, 255])
    // Kernel [1,2,1]⊗[1,2,1] / 16 -> corners 255/16=15.94→16, edges 510/16=31.875→32.
    expect(px(result.data, 3, 0, 0)).toEqual([255, 0, 0, 16])
    expect(px(result.data, 3, 2, 0)).toEqual([255, 0, 0, 16])
    expect(px(result.data, 3, 0, 2)).toEqual([255, 0, 0, 16])
    expect(px(result.data, 3, 2, 2)).toEqual([255, 0, 0, 16])
    expect(px(result.data, 3, 1, 0)).toEqual([255, 0, 0, 32])
    expect(px(result.data, 3, 0, 1)).toEqual([255, 0, 0, 32])
    expect(px(result.data, 3, 2, 1)).toEqual([255, 0, 0, 32])
    expect(px(result.data, 3, 1, 2)).toEqual([255, 0, 0, 32])

    // Radius 2: kernel [1,4,6,4,1]/16 per axis, 5x5 canvas, corner 255/256 -> 1, edge-adjacent 4*255/256 -> 4.
    const r2 = await alphaShadowPixels(source, 1, 1, { color: '#0000ff', opacity: 100, offsetX: 0, offsetY: 0, blurRadius: 2 }, noYield)
    expect(r2.width).toBe(5)
    expect(r2.height).toBe(5)
    expect(r2.kernelLength).toBe(5)
    expect(px(r2.data, 5, 0, 0)).toEqual([0, 0, 255, 1])
    expect(px(r2.data, 5, 1, 0)).toEqual([0, 0, 255, 4])
    expect(px(r2.data, 5, 0, 1)).toEqual([0, 0, 255, 4])
    expect(px(r2.data, 5, 2, 2)).toEqual([10, 20, 30, 255])
    // Distance (1,1) from center: 4*4/256 * 255 = 15.94 -> 16; (1,0): 4*6/256 * 255 = 23.9 -> 24.
    expect(px(r2.data, 5, 1, 1)).toEqual([0, 0, 255, 16])
    expect(px(r2.data, 5, 2, 1)).toEqual([0, 0, 255, 24])
  })

  it('composites semi-transparent source over shadow using exact straight-alpha source-over', async () => {
    const source = image([[200, 100, 50, 128]])
    const result = await alphaShadowPixels(source, 1, 1, { color: '#000000', opacity: 50, offsetX: 0, offsetY: 0, blurRadius: 0 }, noYield)
    // shadow alpha round(128*50/100)=64; den=128*255+64*127=40768; outA=round(40768/255)=160
    // outR=round(200*128*255/40768)=round(160.12)=160; G=80; B=40.
    expect(px(result.data, 1, 0, 0)).toEqual([160, 80, 40, 160])
    expect(result.visibleSourcePixels).toBe(1)
    expect(result.shadowPixels).toBe(1)

    const opaqueWindow = await alphaShadowPixels(image([[255, 255, 255, 0]]), 1, 1, { color: '#123456', opacity: 100, offsetX: 0, offsetY: 0, blurRadius: 0 }, noYield)
    expect(Array.from(opaqueWindow.data)).toEqual([0, 0, 0, 0])
    expect(opaqueWindow.visibleSourcePixels).toBe(0)
    expect(opaqueWindow.shadowPixels).toBe(0)
  })

  it('ignores hidden RGB in alpha=0 pixels and handles fully transparent inputs', async () => {
    const a = image([[200, 100, 50, 128], [255, 0, 0, 0]])
    const b = image([[200, 100, 50, 128], [0, 255, 255, 0]])
    const cfg = { color: '#112233', opacity: 60, offsetX: -1, offsetY: 1, blurRadius: 1 }
    const ra = await alphaShadowPixels(a, 2, 1, cfg, noYield)
    const rb = await alphaShadowPixels(b, 2, 1, cfg, noYield)
    expect(Array.from(ra.data)).toEqual(Array.from(rb.data))
    expect(ra.width).toBe(4)
    expect(ra.height).toBe(3)
    expect(ra.visibleSourcePixels).toBe(1)

    const allClear = await alphaShadowPixels(image([[9, 8, 7, 0], [1, 2, 3, 0]]), 2, 1, cfg, noYield)
    expect(allClear.width).toBe(4)
    expect(allClear.height).toBe(3)
    expect(allClear.data.every((v) => v === 0)).toBe(true)
    expect(allClear.visibleSourcePixels).toBe(0)
    expect(allClear.shadowPixels).toBe(0)
  })

  it('normalizes API patches and strictly validates config ranges', () => {
    expect(normalizeShadowConfig(undefined)).toEqual({ config: DEFAULT_SHADOW_CONFIG, warnings: [] })
    expect(DEFAULT_SHADOW_CONFIG).toEqual({ color: '#000000', opacity: 40, offsetX: 8, offsetY: 8, blurRadius: 4 })
    expect(normalizeShadowConfig('x')).toMatchObject({ warnings: [{ field: 'config', reason: 'expected-object' }] })
    expect(normalizeShadowConfig({ color: 'ABCDEF', opacity: '55.5', offsetX: -12, offsetY: '3', blurRadius: 0 })).toEqual({
      config: { color: '#abcdef', opacity: 55.5, offsetX: -12, offsetY: 3, blurRadius: 0 },
      warnings: [],
    })
    expect(normalizeShadowConfig({ color: 'red' }).warnings).toContainEqual({ field: 'color', reason: 'expected-hex-color' })
    expect(normalizeShadowConfig({ opacity: Number.NaN }).warnings).toContainEqual({ field: 'opacity', reason: 'expected-0-100' })
    expect(normalizeShadowConfig({ opacity: 101 }).warnings).toContainEqual({ field: 'opacity', reason: 'expected-0-100' })
    expect(normalizeShadowConfig({ offsetX: 1.5 }).warnings[0].field).toBe('offsetX')
    expect(normalizeShadowConfig({ offsetY: 1025 }).warnings[0].field).toBe('offsetY')
    expect(normalizeShadowConfig({ blurRadius: 11 }).warnings[0].field).toBe('blurRadius')
    expect(normalizeShadowConfig({ blurRadius: 1.2 }).warnings[0].field).toBe('blurRadius')
    expect(parseShadowConfig(undefined)).toEqual(DEFAULT_SHADOW_CONFIG)
    expect(() => parseShadowConfig({ color: '#fff' })).toThrow()
    expect(() => parseShadowConfig({ opacity: -1 })).toThrow()
    expect(() => parseShadowConfig({ offsetX: MAX_SHADOW_OFFSET + 1 })).toThrow()
    expect(() => parseShadowConfig({ offsetY: -MAX_SHADOW_OFFSET - 1 })).toThrow()
    expect(() => parseShadowConfig({ blurRadius: MAX_SHADOW_BLUR_RADIUS + 1 })).toThrow()
    expect(() => parseShadowConfig({ blurRadius: 2.5 })).toThrow()
    expect(() => parseShadowConfig([])).toThrow()
  })

  it('enforces source/output/operation limits and input length', async () => {
    const data = new Uint8ClampedArray(4)
    await expect(alphaShadowPixels(data, 0, 1, undefined, noYield)).rejects.toMatchObject({ code: 'SHADOW-1001' })
    await expect(alphaShadowPixels(data, 2, 2, undefined, noYield)).rejects.toMatchObject({ code: 'SHADOW-1001' })
    await expect(alphaShadowPixels(new Uint8ClampedArray(4 * 4097 * 4), 4097, 1, undefined, noYield)).rejects.toMatchObject({ code: 'SHADOW-1004' })
    // 4096 pixel wide source + positive offset produces >4096 px output.
    const wide = new Uint8ClampedArray(4096 * 4)
    await expect(alphaShadowPixels(wide, 4096, 1, { offsetX: 1, blurRadius: 0 }, noYield)).rejects.toMatchObject({ code: 'SHADOW-1004' })
    expect(MAX_SHADOW_OUTPUT_EDGE).toBe(4096)
    // 2048*1953 = 3,999,744 pixels passes pixel limits but exceeds 200M operations at radius 10.
    const big = new Uint8ClampedArray(2048 * 1953 * 4)
    await expect(alphaShadowPixels(big, 2048, 1953, { offsetX: 0, offsetY: 0, blurRadius: 10 }, noYield)).rejects.toMatchObject({ code: 'SHADOW-1004' })
  })

  it('yields and cancels with SHADOW-9001', async () => {
    const data = new Uint8ClampedArray(32 * 32 * 4).fill(200)
    await expect(alphaShadowPixels(data, 32, 32, undefined, { ...noYield, shouldCancel: () => true })).rejects.toMatchObject({ code: 'SHADOW-9001' })
    let yields = 0
    await expect(
      alphaShadowPixels(data, 32, 32, undefined, {
        yieldEvery: async () => {
          yields += 1
        },
        shouldCancel: () => yields >= 2,
      }),
    ).rejects.toMatchObject({ code: 'SHADOW-9001' })
    expect(yields).toBeGreaterThanOrEqual(2)
  })
})
