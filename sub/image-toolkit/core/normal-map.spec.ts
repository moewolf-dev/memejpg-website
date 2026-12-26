import { describe, expect, it } from 'vitest'

import { DEFAULT_NORMAL_MAP_CONFIG, normalMapPixels, normalizeNormalMapConfig } from './normal-map'

function pixels(list: number[][]): Uint8ClampedArray {
  return new Uint8ClampedArray(list.flat())
}

describe('tangent-space normal map', () => {
  it('maps a flat height field to (128,128,255) and ignores alpha', () => {
    const flat = normalMapPixels(pixels([[128, 128, 128, 0], [128, 128, 128, 64], [128, 128, 128, 128], [128, 128, 128, 255]]), 2, 2, DEFAULT_NORMAL_MAP_CONFIG)
    expect(Array.from(flat.data)).toEqual([
      128, 128, 255, 255, 128, 128, 255, 255,
      128, 128, 255, 255, 128, 128, 255, 255,
    ])
  })

  it('produces known slope normals with explicit OpenGL/DirectX green direction', () => {
    const horizontal = normalMapPixels(pixels([[0, 0, 0, 255], [128, 128, 128, 255], [255, 255, 255, 255]]), 3, 1, { strength: 1, boundary: 'clamp', green: 'opengl' })
    expect(Array.from(horizontal.data.slice(4, 8))).toEqual([37, 128, 218, 255])
    const vertical = pixels([[0, 0, 0, 255], [128, 128, 128, 255], [255, 255, 255, 255]])
    const opengl = normalMapPixels(vertical, 1, 3, { strength: 1, boundary: 'clamp', green: 'opengl' })
    expect(Array.from(opengl.data.slice(4, 8))).toEqual([128, 218, 218, 255])
    const directx = normalMapPixels(vertical, 1, 3, { strength: 1, boundary: 'clamp', green: 'directx' })
    expect(Array.from(directx.data.slice(4, 8))).toEqual([128, 37, 218, 255])
  })

  it('honours clamp vs wrap boundaries and normalizes config', () => {
    const edge = pixels([[0, 0, 0, 255], [0, 0, 0, 255], [255, 255, 255, 255]])
    const clamp = normalMapPixels(edge, 3, 1, { strength: 1, boundary: 'clamp', green: 'opengl' })
    expect(Array.from(clamp.data.slice(0, 4))).toEqual([128, 128, 255, 255])
    const wrap = normalMapPixels(edge, 3, 1, { strength: 1, boundary: 'wrap', green: 'opengl' })
    expect(Array.from(wrap.data.slice(0, 4))).toEqual([218, 128, 218, 255])
    expect(normalizeNormalMapConfig(undefined)).toEqual({ config: DEFAULT_NORMAL_MAP_CONFIG, warnings: [] })
    expect(normalizeNormalMapConfig({ strength: 99, boundary: 'mirror', green: 'y' })).toEqual({
      config: { strength: 20, boundary: 'clamp', green: 'opengl' },
      warnings: [
        { field: 'strength', reason: 'clamped-1-20' },
        { field: 'boundary', reason: 'expected-clamp-or-wrap' },
        { field: 'green', reason: 'expected-opengl-or-directx' },
      ],
    })
    expect(normalizeNormalMapConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
    expect(() => normalMapPixels(new Uint8ClampedArray(4), 2, 2, DEFAULT_NORMAL_MAP_CONFIG)).toThrow()
  })
})
