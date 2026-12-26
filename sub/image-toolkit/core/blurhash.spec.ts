import { describe, expect, it } from 'vitest'

import { decodeBlurhash, encodeBlurhash, normalizeBlurhashConfig } from './blurhash'

function image(
  width: number,
  height: number,
  color: (x: number, y: number, width: number, height: number) => [number, number, number],
): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const at = (y * width + x) * 4
      const [r, g, b] = color(x, y, width, height)
      data.set([r, g, b, 255], at)
    }
  }
  return data
}

describe('BlurHash encode/decode', () => {
  // Fixtures match blurhash@2.0.5 (woltapp/blurhash commit 712a47f9) for identical pixels.
  it('matches upstream encoded strings for 4×3 and 2×2 component fixtures', () => {
    expect(encodeBlurhash(image(4, 3, () => [255, 0, 0]), 4, 3, 4, 3)).toBe('L~TI:j|cfQ|c|c$5fQ$5fQfQfQfQ')
    expect(encodeBlurhash(image(4, 3, () => [255, 0, 0]), 4, 3, 2, 2)).toBe('A~TI:j|c|c$5')
    expect(encodeBlurhash(image(8, 8, (x, y, w, h) => [Math.round((x / (w - 1)) * 255), Math.round((y / (h - 1)) * 255), 128]), 8, 8, 4, 3)).toBe(
      'LEI5Yd4Qa|~o_eD=fQr1f7fQfQfQ',
    )
    expect(encodeBlurhash(image(4, 4, (x, y) => ((x + y) % 2 ? [255, 255, 255] : [0, 0, 0])), 4, 4, 2, 2)).toBe('AfLqe9~q~qfQ')
  })

  it('decodes a known hash and round-trips a solid colour', () => {
    const decoded = decodeBlurhash('L~TI:j|cfQ|c|c$5fQ$5fQfQfQfQ', 4, 4)
    expect(decoded).toHaveLength(64)
    expect(Array.from(decoded.slice(0, 4))).toEqual([255, 0, 0, 255])
    const solid = encodeBlurhash(image(4, 2, () => [0, 0, 255]), 4, 2, 1, 1)
    const blue = decodeBlurhash(solid, 2, 2)
    expect(Array.from(blue.slice(0, 4))).toEqual([0, 0, 255, 255])
  })

  it('rejects invalid components, buffers and hashes; normalizes config', () => {
    expect(() => encodeBlurhash(new Uint8ClampedArray(4), 1, 1, 0, 3)).toThrow('between 1 and 9')
    expect(() => encodeBlurhash(new Uint8ClampedArray(4), 2, 2, 4, 3)).toThrow('dimensions do not match')
    expect(() => decodeBlurhash('short', 2, 2)).toThrow('at least 6')
    expect(() => decodeBlurhash('L~TI:j|cfQ', 2, 2)).toThrow('length mismatch')
    expect(() => decodeBlurhash('!!!!!!', 2, 2)).toThrow('invalid BlurHash character')
    expect(normalizeBlurhashConfig(undefined)).toEqual({ config: { componentX: 4, componentY: 3 }, warnings: [] })
    expect(normalizeBlurhashConfig({ componentX: 12, componentY: 0 }).config).toEqual({ componentX: 9, componentY: 1 })
    expect(normalizeBlurhashConfig({ componentX: 'x' }).warnings).toHaveLength(1)
    expect(normalizeBlurhashConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
  })
})
