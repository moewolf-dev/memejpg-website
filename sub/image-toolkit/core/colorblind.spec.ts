import { describe, expect, it } from 'vitest'

import { normalizeColorblindConfig, simulateColor, simulateRgba, type ColorBlindnessType } from './colorblind'

// Expected values were taken from @cantoo/color-blindness 1.0.5 (MIT) output for the same inputs.
const HEX: Record<ColorBlindnessType, { full: string[]; mild: string[] }> = {
  protanopia: {
    full: ['907f17', 'f9dc00', '004a9b', 'fff7da', 'ab9a42'],
    mild: ['b8510f', '9ee900', '002fbf', 'fffa8b', 'ca893d'],
  },
  deuteranopia: {
    full: ['fd0043', 'ffd1d3', '9b0033', 'fff4f5', 'ff657a'],
    mild: ['fe002b', 'a2e286', '63007d', 'fff89c', 'ff6761'],
  },
  tritanopia: {
    full: ['fd1000', '76edff', '005559', 'fff4f9', 'ff676d'],
    mild: ['fe0a00', '4bf4a2', '003695', 'fff89e', 'ff6859'],
  },
  achromatopsia: {
    full: ['363636', 'b6b6b6', '121212', 'ededed', '878787'],
    mild: ['7f2222', '74d174', '0b0b68', 'f4f497', 'b37d69'],
  },
}
const SAMPLES: Array<[number, number, number]> = [
  [255, 0, 0],
  [0, 255, 0],
  [0, 0, 255],
  [255, 255, 0],
  [255, 107, 53],
]
const hex = (rgb: [number, number, number]): string =>
  rgb.map((value) => value.toString(16).padStart(2, '0')).join('')

describe('colour blindness simulation', () => {
  for (const type of Object.keys(HEX) as ColorBlindnessType[]) {
    for (const anomalize of [false, true]) {
      it(`matches the upstream package for ${type}${anomalize ? ' (mild)' : ''}`, () => {
        const key = anomalize ? 'mild' : 'full'
        const actual = SAMPLES.map(([r, g, b]) => hex(simulateColor(r, g, b, { type, anomalize })))
        expect(actual).toEqual(HEX[type][key])
      })
    }
  }

  it('preserves alpha and does not mutate the source buffer', () => {
    const source = new Uint8ClampedArray([255, 0, 0, 128, 0, 255, 0, 255])
    const output = simulateRgba(source, { type: 'protanopia', anomalize: false })
    expect(output[3]).toBe(128)
    expect(output[7]).toBe(255)
    expect(Array.from(source)).toEqual([255, 0, 0, 128, 0, 255, 0, 255])
    expect(Array.from(output.slice(0, 3))).toEqual([144, 127, 23])
  })

  it('normalizes known types and warns for bad fields', () => {
    expect(normalizeColorblindConfig({ type: 'tritanopia', anomalize: true })).toEqual({
      config: { type: 'tritanopia', anomalize: true },
      warnings: [],
    })
    const bad = normalizeColorblindConfig({ type: 'custom', anomalize: 'yes' })
    expect(bad.config).toEqual({ type: 'deuteranopia', anomalize: false })
    expect(bad.warnings).toHaveLength(2)
  })
})
