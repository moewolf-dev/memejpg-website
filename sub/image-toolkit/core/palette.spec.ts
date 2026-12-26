import { describe, expect, it } from 'vitest'

import { extractPalette, normalizePaletteConfig, paletteCss, rgbToHex, rgbToOklch } from './palette'

function blocks(width: number, height: number, colors: Array<[number, number, number]>): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let index = 0; index < width * height; index += 1) {
    const color = colors[Math.min(colors.length - 1, Math.floor(index / (width * height / colors.length)))]
    data.set([color[0], color[1], color[2], 255], index * 4)
  }
  return data
}

describe('palette extraction and CSS variables', () => {
  it('extracts dominant colours sorted by population and exact synthetic values', () => {
    const pixels = blocks(10, 10, [
      [229, 57, 53],
      [229, 57, 53],
      [30, 136, 229],
      [229, 57, 53],
      [229, 57, 53],
      [229, 57, 53],
      [30, 136, 229],
      [67, 160, 71],
    ])
    const colors = extractPalette(pixels, 10, 10, { count: 3 })
    expect(colors.map((color) => color.hex)).toEqual(['#e53935', '#1e88e5', '#43a047'])
    expect(colors.map((color) => color.population).sort((a, b) => b - a)).toEqual(
      [...colors.map((color) => color.population)].sort((a, b) => b - a),
    )
    expect(colors[0]).toMatchObject({ r: 229, g: 57, b: 53 })
    expect(colors[0].oklch).toMatch(/^oklch\(\d+\.\d% \d+\.\d{4} \d+\.\d{2}\)$/)
  })

  it('formats CSS custom properties with hex and OKLCH values', () => {
    const css = paletteCss(extractPalette(blocks(4, 4, [[229, 57, 53]] as Array<[number, number, number]>), 4, 4, { count: 1 }))
    expect(css).toContain(':root {')
    expect(css).toContain('--color-1: #e53935;')
    expect(css).toMatch(/--color-1-oklch: oklch\([\d.]+% [\d.]+ [\d.]+\);/)
    expect(css).toContain('}')
  })

  it('ignores transparent/near-white pixels and falls back on a white-only image', () => {
    const transparent = new Uint8ClampedArray([255, 0, 0, 0])
    expect(extractPalette(transparent, 1, 1, { count: 5 })).toEqual([])
    const white = new Uint8ClampedArray([255, 255, 255, 255])
    expect(extractPalette(white, 1, 1, { count: 5 })[0].hex).toBe('#ffffff')
  })

  it('converts canonical colours and normalizes count', () => {
    expect(rgbToHex(255, 0, 0)).toBe('#ff0000')
    expect(rgbToOklch(255, 0, 0)).toMatch(/^oklch\(62\.\d% 0\.2\d+ 29\.\d+\)$/)
    expect(normalizePaletteConfig(undefined)).toEqual({ config: { count: 5 }, warnings: [] })
    expect(normalizePaletteConfig({ count: 99 }).config).toEqual({ count: 10 })
    expect(normalizePaletteConfig({ count: 1 }).config).toEqual({ count: 2 })
    expect(normalizePaletteConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
  })
})
