import { describe, expect, it } from 'vitest'

import {
  cropSpriteFrame,
  normalizeSpriteSplitConfig,
  parseSpriteConfigText,
  spriteOutputName,
  validateSpriteFrameBounds,
  validateSpriteFrames,
} from './sprite-split'

describe('sprite-split schema and validation', () => {
  it('accepts the strict frames schema and normalizes output names', () => {
    const frames = validateSpriteFrames([
      { name: 'idle-0', x: 0, y: 0, w: 2, h: 2 },
      { name: 'run.PNG', x: 2, y: 0, w: 2, h: 2 },
    ])
    expect(frames).toEqual([
      { name: 'idle-0', x: 0, y: 0, w: 2, h: 2 },
      { name: 'run.PNG', x: 2, y: 0, w: 2, h: 2 },
    ])
    expect(frames.map(spriteOutputName)).toEqual(['idle-0.png', 'run.png'])
    expect(parseSpriteConfigText('{"frames":[{"name":"hero","x":1,"y":2,"w":3,"h":4}]}')).toEqual({
      frames: [{ name: 'hero', x: 1, y: 2, w: 3, h: 4 }],
    })
  })

  it('rejects invalid JSON, extra fields, external URLs, unsafe/duplicate names and bad bounds', () => {
    expect(() => parseSpriteConfigText('{bad')).toThrow(/invalid/)
    expect(() => parseSpriteConfigText('{"frames":[{"name":"a","x":0,"y":0,"w":1,"h":1}],"image":"https://x/y.png"}')).toThrow(/frames/)
    expect(() => validateSpriteFrames([{ name: 'a', x: 0, y: 0, w: 1, h: 1, url: 'https://x/y.png' }])).toThrow(/exactly/)
    expect(() => validateSpriteFrames([])).toThrow(/1-128/)
    expect(() => validateSpriteFrames(Array.from({ length: 129 }, (_, i) => ({ name: `f${i}`, x: 0, y: 0, w: 1, h: 1 })))).toThrow(/1-128/)
    for (const name of ['../evil', 'a/b', 'a\\b', '.hidden', 'bad name', 'CON', 'nul.png', 'foo..bar']) {
      expect(() => validateSpriteFrames([{ name, x: 0, y: 0, w: 1, h: 1 }])).toThrow(/name/)
    }
    expect(() => validateSpriteFrames([
      { name: 'Hero.png', x: 0, y: 0, w: 1, h: 1 },
      { name: 'hero', x: 1, y: 0, w: 1, h: 1 },
    ])).toThrow(/duplicate/)
    expect(() => validateSpriteFrames([{ name: 'a', x: -1, y: 0, w: 1, h: 1 }])).toThrow(/range/)
    expect(() => validateSpriteFrames([{ name: 'a', x: 0, y: 0, w: 0, h: 1 }])).toThrow(/range/)
    expect(() => validateSpriteFrames([{ name: 'a', x: 0.5, y: 0, w: 1, h: 1 }])).toThrow(/integer/)
  })

  it('reports config warnings and falls back to an empty frame table on invalid input', () => {
    expect(normalizeSpriteSplitConfig({ frames: [{ name: 'ok', x: 0, y: 0, w: 2, h: 2 }] })).toEqual({
      config: { frames: [{ name: 'ok', x: 0, y: 0, w: 2, h: 2 }] },
      warnings: [],
    })
    const invalid = normalizeSpriteSplitConfig({ frames: [{ name: '../x', x: 0, y: 0, w: 1, h: 1 }] })
    expect(invalid.config.frames).toEqual([])
    expect(invalid.warnings).toEqual([{ field: 'frames', reason: expect.stringContaining('name') }])
    expect(normalizeSpriteSplitConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
  })
})

describe('sprite-split bounds and pixels', () => {
  it('validates sheet bounds and total output pixel budget', () => {
    expect(validateSpriteFrameBounds([{ name: 'a', x: 2, y: 2, w: 2, h: 2 }], 4, 4)).toBe(4)
    expect(() => validateSpriteFrameBounds([{ name: 'a', x: 3, y: 0, w: 2, h: 1 }], 4, 4)).toThrow(/bounds/)
    const frames = Array.from({ length: 128 }, (_, i) => ({ name: `f${i}`, x: 0, y: 0, w: 1024, h: 512 }))
    expect(() => validateSpriteFrameBounds(frames, 1024, 512)).toThrow(/total cropped pixels/)
  })

  it('crops exact RGBA pixels and alpha including transparent source pixels', () => {
    const sheet = new Uint8ClampedArray(4 * 4 * 4)
    for (let y = 0; y < 4; y += 1) {
      for (let x = 0; x < 4; x += 1) {
        const at = (y * 4 + x) * 4
        sheet.set([x * 10, y * 20, x + y, (x + y) % 2 === 0 ? 255 : 64], at)
      }
    }
    const cropped = cropSpriteFrame(sheet, 4, 4, { name: 'patch', x: 1, y: 1, w: 2, h: 2 })
    expect([cropped.width, cropped.height]).toEqual([2, 2])
    expect(Array.from(cropped.data.subarray(0, 4))).toEqual([10, 20, 2, 255])
    expect(Array.from(cropped.data.subarray(4, 8))).toEqual([20, 20, 3, 64])
    expect(Array.from(cropped.data.subarray(8, 12))).toEqual([10, 40, 3, 64])
    expect(Array.from(cropped.data.subarray(12, 16))).toEqual([20, 40, 4, 255])
  })
})
