import { describe, expect, it } from 'vitest'

import {
  CHROMA_EDGE_MODES,
  chromaKeyPixels,
  DEFAULT_CHROMA_CONFIG,
  normalizeChromaKeyConfig,
} from './chroma'

function pixels(list: number[][]): Uint8ClampedArray {
  return new Uint8ClampedArray(list.flat())
}

describe('chroma key configuration', () => {
  it('normalizes and clamps configuration with warnings', () => {
    expect(normalizeChromaKeyConfig(undefined)).toEqual({ config: DEFAULT_CHROMA_CONFIG, warnings: [] })
    expect(normalizeChromaKeyConfig({ keyColor: '#00FF00', tolerance: 0, edgeMode: 'soft', softness: 100 })).toEqual({
      config: { keyColor: '#00ff00', tolerance: 0, edgeMode: 'soft', softness: 100 },
      warnings: [],
    })
    const bad = normalizeChromaKeyConfig({ keyColor: 'green', tolerance: 150, edgeMode: 'wavy', softness: -5 })
    expect(bad.config).toEqual({ keyColor: '#00ff00', tolerance: 100, edgeMode: 'hard', softness: 0 })
    expect(bad.warnings.map((warning) => warning.field)).toEqual(['keyColor', 'tolerance', 'edgeMode', 'softness'])
    expect(normalizeChromaKeyConfig({ tolerance: 'x' }).warnings).toEqual([{ field: 'tolerance', reason: 'expected-number' }])
    expect(normalizeChromaKeyConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
    expect(CHROMA_EDGE_MODES).toEqual(['hard', 'soft', 'despill'])
  })
})

describe('chroma key pixel keying', () => {
  it('transparently keys exact matches and near matches within tolerance while keeping farther pixels', () => {
    const source = pixels([
      [0, 255, 0, 255], // exact key
      [40, 255, 0, 255], // distance 40 <= tolerance 10% (44.17)
      [50, 255, 0, 255], // distance 50 > 44.17
      [0, 0, 255, 255], // far blue
      [0, 255, 0, 0], // already transparent
    ])
    const hard = chromaKeyPixels(source, 5, 1, { ...DEFAULT_CHROMA_CONFIG, keyColor: '#00ff00', tolerance: 10, edgeMode: 'hard' })
    expect(hard.keyedPixels).toBe(2)
    expect(hard.softPixels).toBe(0)
    expect(Array.from(hard.data.slice(0, 8))).toEqual([0, 0, 0, 0, 0, 0, 0, 0])
    expect(Array.from(hard.data.slice(8, 12))).toEqual([50, 255, 0, 255])
    expect(Array.from(hard.data.slice(12, 16))).toEqual([0, 0, 255, 255])
    expect(Array.from(hard.data.slice(16, 20))).toEqual([0, 255, 0, 0])
  })

  it('respects tolerance 0 and produces a real alpha ramp in soft mode', () => {
    const exact = chromaKeyPixels(pixels([[0, 255, 0, 255], [0, 255, 1, 255]]), 2, 1, {
      ...DEFAULT_CHROMA_CONFIG,
      keyColor: '#00ff00',
      tolerance: 0,
      edgeMode: 'hard',
    })
    expect(exact.keyedPixels).toBe(1)
    expect(Array.from(exact.data.slice(4, 8))).toEqual([0, 255, 1, 255])

    const soft = chromaKeyPixels(pixels([[50, 255, 0, 255], [90, 255, 0, 255], [0, 0, 255, 255]]), 3, 1, {
      ...DEFAULT_CHROMA_CONFIG,
      keyColor: '#00ff00',
      tolerance: 10,
      edgeMode: 'soft',
      softness: 20,
    })
    expect(soft.keyedPixels).toBe(0)
    expect(soft.softPixels).toBe(2)
    // factor = (distance - inner) / (softness/100 * maxDistance)
    const maxDistance = Math.sqrt(3) * 255
    const inner = 0.1 * maxDistance
    const outer = inner + 0.2 * maxDistance
    const factor50 = (50 - inner) / (outer - inner)
    const factor90 = (90 - inner) / (outer - inner)
    expect(Array.from(soft.data.slice(0, 4))).toEqual([50, 255, 0, Math.round(255 * factor50)])
    expect(Array.from(soft.data.slice(4, 8))).toEqual([90, 255, 0, Math.round(255 * factor90)])
    expect(Array.from(soft.data.slice(8, 12))).toEqual([0, 0, 255, 255])
    expect(soft.data[3]).toBeGreaterThan(0)
    expect(soft.data[3]).toBeLessThan(255)
  })

  it('removes key-colour spill on semi-transparent edges in despill mode and preserves source alpha', () => {
    const source = pixels([
      [128, 128, 0, 128],
      [0, 0, 255, 200],
    ])
    const soft = chromaKeyPixels(source, 2, 1, {
      ...DEFAULT_CHROMA_CONFIG,
      keyColor: '#00ff00',
      tolerance: 0,
      edgeMode: 'soft',
      softness: 50,
    })
    const despill = chromaKeyPixels(source, 2, 1, {
      ...DEFAULT_CHROMA_CONFIG,
      keyColor: '#00ff00',
      tolerance: 0,
      edgeMode: 'despill',
      softness: 50,
    })
    const maxDistance = Math.sqrt(3) * 255
    const factor = (Math.sqrt(2) * 128) / (0.5 * maxDistance)
    expect(soft.data[3]).toBe(Math.round(128 * factor))
    expect(despill.data[3]).toBe(soft.data[3])
    expect(Array.from(soft.data.slice(0, 3))).toEqual([128, 128, 0])
    expect(despill.data[0]).toBe(128)
    expect(despill.data[1]).toBeLessThan(128)
    expect(despill.data[1]).toBeGreaterThan(0)
    expect(despill.data[2]).toBe(0)
    // Far opaque pixel stays exact.
    expect(Array.from(despill.data.slice(4, 8))).toEqual([0, 0, 255, 200])
  })

  it('keys the full image at tolerance 100 and rejects invalid buffers', () => {
    const all = chromaKeyPixels(pixels([[255, 0, 0, 255], [0, 255, 0, 255]]), 2, 1, {
      ...DEFAULT_CHROMA_CONFIG,
      tolerance: 100,
      edgeMode: 'hard',
    })
    expect(all.keyedPixels).toBe(2)
    expect(Array.from(all.data)).toEqual(new Array(8).fill(0))
    expect(() => chromaKeyPixels(new Uint8ClampedArray(4), 2, 2, DEFAULT_CHROMA_CONFIG)).toThrow()
  })
})
