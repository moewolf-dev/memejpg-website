import { describe, expect, it } from 'vitest'

import { assertAnimationLimits, detectAnimationFormat, isApng, scaleRgba } from './animation'

function chunk(type: string, length = 0): number[] {
  return [(length >>> 24) & 255, (length >>> 16) & 255, (length >>> 8) & 255, length & 255, ...Array.from(type).map((c) => c.charCodeAt(0)), ...new Array(length).fill(0), 0, 0, 0, 0]
}

describe('animation helpers', () => {
  it('detects GIF and APNG vs static PNG', () => {
    const gif = Uint8Array.from([...Array.from('GIF89a').map((c) => c.charCodeAt(0)), 1, 0, 1, 0])
    expect(detectAnimationFormat(gif)).toBe('gif')
    const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
    const apng = Uint8Array.from([...png, ...chunk('IHDR', 13), ...chunk('acTL', 8), ...chunk('IDAT', 0)])
    const staticPng = Uint8Array.from([...png, ...chunk('IHDR', 13), ...chunk('IDAT', 0)])
    expect(detectAnimationFormat(apng)).toBe('png')
    expect(isApng(apng)).toBe(true)
    expect(isApng(staticPng)).toBe(false)
    expect(detectAnimationFormat(Uint8Array.from([1, 2, 3]))).toBe('other')
  })

  it('downscales thumbnails to the max edge without upscaling', () => {
    const data = new Uint8ClampedArray(400 * 200 * 4)
    for (let i = 0; i < 400 * 200; i += 1) data.set([10, 20, 30, 255], i * 4)
    const thumb = scaleRgba(data, 400, 200, 160)
    expect(thumb).toMatchObject({ width: 160, height: 80, scaled: true })
    expect(Array.from(thumb.data.slice(0, 4))).toEqual([10, 20, 30, 255])
    const small = scaleRgba(new Uint8ClampedArray(4 * 2 * 4), 4, 2, 160)
    expect(small).toMatchObject({ width: 4, height: 2, scaled: false })
  })

  it('enforces frame and pixel limits', () => {
    expect(() => assertAnimationLimits({ width: 100, height: 100, frameCount: 10 })).not.toThrow()
    expect(() => assertAnimationLimits({ width: 0, height: 10, frameCount: 1 })).toThrow('invalid dimensions')
    expect(() => assertAnimationLimits({ width: 5000, height: 5000, frameCount: 1 })).toThrow('exceeds')
    expect(() => assertAnimationLimits({ width: 100, height: 100, frameCount: 101 })).toThrow('more than 100 frames')
    expect(() => assertAnimationLimits({ width: 1000, height: 1000, frameCount: 40 })).toThrow('total frame pixels')
  })
})
