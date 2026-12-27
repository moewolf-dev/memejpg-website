import { describe, expect, it } from 'vitest'

import { normalizeSpritePackConfig, packSprites, safeSpritePackName } from './sprite-pack'
import { cropSpriteFrame, parseSpriteConfigText } from './sprite-split'

function solid(width: number, height: number, color: [number, number, number, number]): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i += 1) data.set(color, i * 4)
  return data
}

function pixel(data: Uint8ClampedArray, width: number, x: number, y: number): number[] {
  const at = (y * width + x) * 4
  return Array.from(data.subarray(at, at + 4))
}

describe('sprite-pack config and names', () => {
  it('normalizes bounds and rejects invalid values with warnings', () => {
    expect(normalizeSpritePackConfig({ maxWidth: 2, padding: 1 })).toEqual({
      config: { maxWidth: 4, padding: 1 },
      warnings: [{ field: 'maxWidth', reason: 'clamped-4-8192' }],
    })
    expect(normalizeSpritePackConfig({ maxWidth: 99999, padding: 99 })).toEqual({
      config: { maxWidth: 8192, padding: 16 },
      warnings: [
        { field: 'maxWidth', reason: 'clamped-4-8192' },
        { field: 'padding', reason: 'clamped-0-16' },
      ],
    })
    expect(normalizeSpritePackConfig({ maxWidth: 'bad' })).toEqual({
      config: { maxWidth: 2048, padding: 0 },
      warnings: [{ field: 'maxWidth', reason: 'expected-number' }],
    })
    expect(normalizeSpritePackConfig([]).warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
  })

  it('sanitizes dangerous names and resolves duplicates deterministically', () => {
    const used = new Set<string>()
    expect(safeSpritePackName('../evil name.png', used)).toBe('evil_name')
    expect(safeSpritePackName('photo.jpg', used)).toBe('photo')
    expect(safeSpritePackName('photo.png', used)).toBe('photo-2')
    expect(safeSpritePackName('CON.png', used)).toBe('s_CON')
    expect(safeSpritePackName('***.png', used)).toBe('sprite')
    expect(safeSpritePackName('a/b\\c.png', used)).toBe('a_b_c')
  })
})

describe('packSprites', () => {
  it('packs deterministically by shelf rows with padding and exact transparent background', () => {
    const sprites = [
      { name: 'a.png', width: 2, height: 2, data: solid(2, 2, [255, 0, 0, 255]) },
      { name: 'a.jpg', width: 1, height: 1, data: solid(1, 1, [0, 0, 255, 128]) },
      { name: 'b.png', width: 2, height: 1, data: solid(2, 1, [0, 255, 0, 255]) },
    ]
    const result = packSprites(sprites, { maxWidth: 5, padding: 1 })
    expect([result.width, result.height, result.sourceCount, result.padding, result.maxWidth]).toEqual([5, 4, 3, 1, 5])
    expect(result.frames).toEqual([
      { name: 'a', x: 0, y: 0, w: 2, h: 2 },
      { name: 'a-2', x: 0, y: 3, w: 1, h: 1 },
      { name: 'b', x: 3, y: 0, w: 2, h: 1 },
    ])
    expect(pixel(result.data, 5, 0, 0)).toEqual([255, 0, 0, 255])
    expect(pixel(result.data, 5, 3, 0)).toEqual([0, 255, 0, 255])
    expect(pixel(result.data, 5, 0, 3)).toEqual([0, 0, 255, 128])
    expect(pixel(result.data, 5, 2, 0)).toEqual([0, 0, 0, 0])
    expect(pixel(result.data, 5, 0, 2)).toEqual([0, 0, 0, 0])
    expect(pixel(result.data, 5, 4, 3)).toEqual([0, 0, 0, 0])
    expect(packSprites(sprites, { maxWidth: 5, padding: 1 })).toEqual(result)
  })

  it('rejects empty/too many inputs and sprites wider than maxWidth', () => {
    expect(() => packSprites([], { maxWidth: 64, padding: 0 })).toThrow(/1-20/)
    expect(() => packSprites(Array.from({ length: 21 }, (_, i) => ({ name: `s${i}`, width: 1, height: 1, data: solid(1, 1, [0, 0, 0, 255]) })), { maxWidth: 64, padding: 0 })).toThrow(/1-20/)
    expect(() => packSprites([{ name: 'wide', width: 5, height: 1, data: solid(5, 1, [0, 0, 0, 255]) }], { maxWidth: 4, padding: 0 })).toThrow(/maxWidth/)
  })

  it('round-trips exactly through the B13 sprite-split schema and crop', () => {
    const sprites = [
      { name: 'hero.png', width: 2, height: 2, data: new Uint8ClampedArray([10, 20, 30, 255, 40, 50, 60, 64, 70, 80, 90, 128, 0, 0, 0, 0]) },
      { name: 'gem.png', width: 1, height: 2, data: new Uint8ClampedArray([200, 150, 100, 200, 1, 2, 3, 0]) },
    ]
    const packed = packSprites(sprites, { maxWidth: 4, padding: 1 })
    const parsed = parseSpriteConfigText(JSON.stringify({ frames: packed.frames }))
    expect(parsed.frames).toEqual(packed.frames)
    for (const frame of parsed.frames) {
      const original = sprites.find((sprite) => sprite.name.replace(/\.png$/, '') === frame.name)
      expect(original).toBeTruthy()
      const cropped = cropSpriteFrame(packed.data, packed.width, packed.height, frame)
      expect(Array.from(cropped.data)).toEqual(Array.from(original!.data))
    }
  })
})
