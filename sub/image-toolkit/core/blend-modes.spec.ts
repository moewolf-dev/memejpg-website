import { describe, expect, it } from 'vitest'

import { blendOffset, blendPixels, DEFAULT_BLEND_CONFIG, normalizeBlendConfig } from './blend-modes'

function solid(width: number, height: number, color: [number, number, number, number]): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i += 1) data.set(color, i * 4)
  return data
}

function pixel(data: Uint8ClampedArray, width: number, x: number, y: number): number[] {
  const at = (y * width + x) * 4
  return Array.from(data.subarray(at, at + 4))
}

describe('blend-modes config', () => {
  it('normalizes modes/alignment and warns on invalid values', () => {
    expect(normalizeBlendConfig({ mode: 'screen', align: 'top-left' })).toEqual({
      config: { mode: 'screen', align: 'top-left' },
      warnings: [],
    })
    expect(normalizeBlendConfig({ mode: 'add', align: 'left' })).toEqual({
      config: DEFAULT_BLEND_CONFIG,
      warnings: [
        { field: 'mode', reason: 'expected-multiply-screen-or-overlay' },
        { field: 'align', reason: 'expected-center-top-left-or-bottom-right' },
      ],
    })
    expect(normalizeBlendConfig('bad')).toEqual({
      config: DEFAULT_BLEND_CONFIG,
      warnings: [{ field: 'config', reason: 'expected-object' }],
    })
  })

  it('computes base-canvas offsets for center, top-left and bottom-right alignment', () => {
    expect(blendOffset(4, 2, 2, 2, 'center')).toEqual({ x: 1, y: 0 })
    expect(blendOffset(5, 4, 2, 2, 'center')).toEqual({ x: 1, y: 1 })
    expect(blendOffset(4, 2, 2, 2, 'top-left')).toEqual({ x: 0, y: 0 })
    expect(blendOffset(4, 2, 2, 2, 'bottom-right')).toEqual({ x: 2, y: 0 })
    expect(blendOffset(2, 2, 4, 4, 'center')).toEqual({ x: -1, y: -1 })
  })
})

describe('blendPixels', () => {
  const base = solid(1, 1, [200, 100, 50, 255])
  const top = solid(1, 1, [100, 200, 255, 255])

  it('matches exact opaque multiply, screen and overlay pixels', () => {
    expect(pixel(blendPixels(base, 1, 1, top, 1, 1, { mode: 'multiply', align: 'center' }).data, 1, 0, 0)).toEqual([78, 78, 50, 255])
    expect(pixel(blendPixels(base, 1, 1, top, 1, 1, { mode: 'screen', align: 'center' }).data, 1, 0, 0)).toEqual([222, 222, 255, 255])
    expect(pixel(blendPixels(base, 1, 1, top, 1, 1, { mode: 'overlay', align: 'center' }).data, 1, 0, 0)).toEqual([188, 157, 100, 255])
  })

  it('aligns and crops a differently sized top image on base coordinates without touching uncovered base pixels', () => {
    const basePixels = new Uint8ClampedArray([
      10, 20, 30, 255, 40, 50, 60, 255, 70, 80, 90, 255, 100, 110, 120, 255,
      11, 21, 31, 255, 41, 51, 61, 255, 71, 81, 91, 255, 101, 111, 121, 255,
    ])
    const topPixels = solid(2, 2, [0, 0, 0, 255])
    const centered = blendPixels(basePixels, 4, 2, topPixels, 2, 2, { mode: 'multiply', align: 'center' })
    expect([centered.offsetX, centered.offsetY, centered.blendedPixels, centered.totalPixels]).toEqual([1, 0, 4, 8])
    expect(pixel(centered.data, 4, 0, 0)).toEqual(pixel(basePixels, 4, 0, 0))
    expect(pixel(centered.data, 4, 1, 0)).toEqual([0, 0, 0, 255])
    expect(pixel(centered.data, 4, 2, 0)).toEqual([0, 0, 0, 255])
    expect(pixel(centered.data, 4, 3, 0)).toEqual(pixel(basePixels, 4, 3, 0))
    const right = blendPixels(basePixels, 4, 2, topPixels, 2, 2, { mode: 'screen', align: 'bottom-right' })
    expect([right.offsetX, right.offsetY]).toEqual([2, 0])
    expect(pixel(right.data, 4, 1, 1)).toEqual([41, 51, 61, 255])
    expect(pixel(right.data, 4, 2, 1)).toEqual([71, 81, 91, 255])
    const cropped = blendPixels(solid(2, 2, [10, 20, 30, 255]), 2, 2, solid(4, 4, [0, 0, 0, 255]), 4, 4, { mode: 'multiply', align: 'center' })
    expect([cropped.offsetX, cropped.offsetY, cropped.blendedPixels]).toEqual([-1, -1, 4])
    expect(pixel(cropped.data, 2, 0, 0)).toEqual([0, 0, 0, 255])
  })

  it('preserves premultiplied-alpha semantics for transparent and semi-transparent pixels', () => {
    const transparentBase = solid(1, 1, [0, 0, 0, 0])
    const semiTop = solid(1, 1, [200, 150, 100, 128])
    const overEmpty = blendPixels(transparentBase, 1, 1, semiTop, 1, 1, { mode: 'multiply', align: 'center' })
    expect(pixel(overEmpty.data, 1, 0, 0)).toEqual([200, 150, 100, 128])
    expect(overEmpty.blendedPixels).toBe(1)

    const original = solid(1, 1, [10, 20, 30, 200])
    const invisibleTop = solid(1, 1, [255, 255, 255, 0])
    const ignored = blendPixels(original, 1, 1, invisibleTop, 1, 1, { mode: 'overlay', align: 'center' })
    expect(pixel(ignored.data, 1, 0, 0)).toEqual([10, 20, 30, 200])
    expect(ignored.blendedPixels).toBe(0)

    const semiBase = solid(1, 1, [100, 100, 100, 128])
    const semiSource = solid(1, 1, [200, 200, 200, 128])
    expect(pixel(blendPixels(semiBase, 1, 1, semiSource, 1, 1, { mode: 'multiply', align: 'center' }).data, 1, 0, 0))
      .toEqual([126, 126, 126, 192])
    expect(pixel(blendPixels(semiBase, 1, 1, semiSource, 1, 1, { mode: 'screen', align: 'center' }).data, 1, 0, 0))
      .toEqual([174, 174, 174, 192])
    expect(pixel(blendPixels(semiBase, 1, 1, semiSource, 1, 1, { mode: 'overlay', align: 'center' }).data, 1, 0, 0))
      .toEqual([152, 152, 152, 192])
    expect(pixel(blendPixels(semiBase, 1, 1, solid(1, 1, [255, 255, 255, 255]), 1, 1, { mode: 'multiply', align: 'center' }).data, 1, 0, 0))
      .toEqual([177, 177, 177, 255])
  })
})
