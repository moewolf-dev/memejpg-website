import { describe, expect, it } from 'vitest'

import { getForeground, getLuma, lighten, parseColor, RGBtoHex } from '../../src/shims/vuetify-color-utils'

const VUETIFY_LIGHT_COLORS: Record<string, string> = {
  background: '#FFFFFF',
  surface: '#FFFFFF',
  'surface-bright': '#FFFFFF',
  'surface-light': '#EEEEEE',
  'surface-variant': '#424242',
  'on-surface-variant': '#EEEEEE',
  primary: '#1867C0',
  'primary-darken-1': '#1F5592',
  secondary: '#48A9A6',
  'secondary-darken-1': '#018786',
  error: '#B00020',
  info: '#2196F3',
  success: '#4CAF50',
  warning: '#FB8C00',
}

describe('vuetify color utils shim', () => {
  it('accepts pre-parsed RGB objects like Vuetify parseColor', () => {
    const rgb = { r: 24, g: 103, b: 192 }
    expect(parseColor('#1867C0')).toEqual(rgb)
    expect(parseColor(rgb)).toBe(rgb)
    expect(parseColor(parseColor('#1867C0'))).toEqual(rgb)
    expect(parseColor(0x1867c0)).toEqual(rgb)
    expect(parseColor({ h: 0, s: 1, v: 1 })).toEqual({ r: 255, g: 0, b: 0, a: undefined })
    expect(parseColor({ h: 0, s: 1, l: 0.5 })).toEqual({ r: 255, g: 0, b: 0, a: undefined })
    expect(getLuma(rgb)).toBeCloseTo(getLuma('#1867C0'), 12)
    expect(getForeground(rgb)).toBe(getForeground('#1867C0'))
    expect(getForeground({ r: 255, g: 255, b: 255 })).toBe('#000')
    expect(getForeground({ r: 0, g: 0, b: 0 })).toBe('#fff')
  })

  it('survives the Vuetify theme entry genOnColors and genVariations round trip', () => {
    const colors: Record<string, string> = {
      ...VUETIFY_LIGHT_COLORS,
      primary: '#000000',
      surface: '#F5F5F5',
      custom: '#123456',
    }
    const onColors: Record<string, string> = {}
    const cssVariables: string[] = []
    for (const [name, value] of Object.entries(colors)) {
      const colorVal = parseColor(value)
      expect(() => getForeground(colorVal)).not.toThrow()
      onColors[`on-${name}`] = getForeground(colorVal)
      expect(onColors[`on-${name}`]).toBe(getForeground(value))
      const rgb = parseColor(colorVal)
      cssVariables.push(`${name}:${rgb.r},${rgb.g},${rgb.b}:${getLuma(colorVal) > 0.18 ? 1 : 2}`)
    }
    expect(cssVariables).toContain('primary:0,0,0:2')
    const varied = RGBtoHex(lighten(parseColor(colors.primary), 1))
    expect(varied).toMatch(/^#[0-9A-F]{6}$/)
    expect(() => parseColor(colors.custom)).not.toThrow()
  })
})
