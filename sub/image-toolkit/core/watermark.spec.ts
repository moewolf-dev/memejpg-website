import { describe, expect, it } from 'vitest'

import {
  DEFAULT_WATERMARK_CONFIG,
  MAX_WATERMARK_TEXT,
  normalizeWatermarkConfig,
  WATERMARK_POSITIONS,
  watermarkPlacements,
} from './watermark'

describe('watermark configuration', () => {
  it('normalizes valid partial updates without warnings', () => {
    expect(normalizeWatermarkConfig(undefined)).toEqual({ config: DEFAULT_WATERMARK_CONFIG, warnings: [] })
    expect(
      normalizeWatermarkConfig({
        type: 'image',
        opacity: 75,
        rotation: -45,
        position: 'top-left',
        tile: true,
        scale: 50,
      }),
    ).toEqual({
      config: { ...DEFAULT_WATERMARK_CONFIG, type: 'image', opacity: 75, rotation: -45, position: 'top-left', tile: true, scale: 50 },
      warnings: [],
    })
  })

  it('clamps hostile values and rejects invalid fields with warnings', () => {
    const longText = `  ${'A'.repeat(MAX_WATERMARK_TEXT + 20)}  `
    const { config, warnings } = normalizeWatermarkConfig({
      type: 'video',
      text: longText,
      fontSize: 999,
      color: 'not-a-color',
      opacity: -20,
      rotation: 999,
      position: 'diagonal',
      tile: 'yes',
      scale: 1,
    })
    expect(config.type).toBe('text')
    expect(config.text).toHaveLength(MAX_WATERMARK_TEXT)
    expect(config.fontSize).toBe(200)
    expect(config.color).toBe(DEFAULT_WATERMARK_CONFIG.color)
    expect(config.opacity).toBe(0)
    expect(config.rotation).toBe(180)
    expect(config.position).toBe('bottom-right')
    expect(config.tile).toBe(false)
    expect(config.scale).toBe(5)
    expect(warnings.map((warning) => warning.field).sort()).toEqual(
      ['color', 'fontSize', 'opacity', 'position', 'rotation', 'scale', 'text', 'tile', 'type'].sort(),
    )
    expect(normalizeWatermarkConfig('bad').warnings).toEqual([{ field: 'config', reason: 'expected-object' }])
    expect(normalizeWatermarkConfig({ text: 42, fontSize: 'NaN' }).warnings.map((warning) => warning.field)).toEqual(['text', 'fontSize'])
    expect(normalizeWatermarkConfig({ text: '  hello  ' }).config.text).toBe('hello')
    expect(normalizeWatermarkConfig({ color: '#AABBCC' }).config.color).toBe('#aabbcc')
    expect(normalizeWatermarkConfig({ color: '#ABC' }).warnings).toEqual([{ field: 'color', reason: 'expected-hex-color' }])
  })

  it('lists all five positions in a stable order', () => {
    expect(WATERMARK_POSITIONS).toEqual(['top-left', 'top-right', 'bottom-left', 'bottom-right', 'center'])
  })
})

describe('watermark placement', () => {
  it('anchors corner and centre placements with a 4% minimum-8px margin', () => {
    const base = { tile: false }
    const size = { width: 1000, height: 800, stampWidth: 100, stampHeight: 50 }
    expect(watermarkPlacements(size.width, size.height, size.stampWidth, size.stampHeight, { ...base, position: 'top-left' })).toEqual([{ x: 32, y: 32 }])
    expect(watermarkPlacements(size.width, size.height, size.stampWidth, size.stampHeight, { ...base, position: 'top-right' })).toEqual([{ x: 868, y: 32 }])
    expect(watermarkPlacements(size.width, size.height, size.stampWidth, size.stampHeight, { ...base, position: 'bottom-left' })).toEqual([{ x: 32, y: 718 }])
    expect(watermarkPlacements(size.width, size.height, size.stampWidth, size.stampHeight, { ...base, position: 'bottom-right' })).toEqual([{ x: 868, y: 718 }])
    expect(watermarkPlacements(size.width, size.height, size.stampWidth, size.stampHeight, { ...base, position: 'center' })).toEqual([{ x: 450, y: 375 }])
    // Tiny image: minimum 8px margin wins and never negative before clamp.
    expect(watermarkPlacements(20, 20, 16, 16, { tile: false, position: 'bottom-right' })).toEqual([{ x: 8, y: 8 }])
  })

  it('tiles a balanced grid centred over the canvas', () => {
    const placements = watermarkPlacements(200, 100, 40, 20, { tile: true, position: 'center' })
    expect(placements).toHaveLength(16)
    expect(placements[0]).toEqual({ x: -4, y: -14 })
    expect(placements[3]).toEqual({ x: 164, y: -14 })
    expect(placements[12]).toEqual({ x: -4, y: 94 })
    expect(watermarkPlacements(20, 20, 100, 50, { tile: true, position: 'center' })).toEqual([{ x: -40, y: -15 }])
  })
})
