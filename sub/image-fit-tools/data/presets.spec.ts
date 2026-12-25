import { describe, expect, it } from 'vitest'

import { avatarPresets, documentPresets, findPreset } from './presets'

describe('image-fit presets', () => {
  it('contains unique ids', () => {
    const ids = [...documentPresets, ...avatarPresets].map((preset) => preset.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('contains every requested document print size', () => {
    expect(documentPresets.find((preset) => preset.id === 'cn-1-inch')).toMatchObject({ widthMm: 25, heightMm: 35 })
    expect(documentPresets.find((preset) => preset.id === 'print-2-5-inch')).toMatchObject({
      widthMm: 63.5,
      heightMm: 88.9,
    })
    expect(documentPresets.find((preset) => preset.id === 'cn-3-inch')).toMatchObject({
      widthMm: 55,
      heightMm: 84,
    })
  })

  it('keeps every social preset square', () => {
    expect(avatarPresets.length).toBeGreaterThanOrEqual(20)
    for (const preset of avatarPresets) expect(preset.width).toBe(preset.height)
  })

  it('keeps all document presets inside the pixel ceiling', () => {
    for (const preset of documentPresets) {
      expect(preset.width).toBeLessThanOrEqual(4096)
      expect(preset.height).toBeLessThanOrEqual(4096)
      expect(preset.width * preset.height).toBeLessThanOrEqual(16_777_216)
    }
  })

  it('resolves presets by kind', () => {
    expect(findPreset('document', 'passport-us')?.width).toBe(600)
    expect(findPreset('avatar', 'instagram')?.width).toBe(320)
    expect(findPreset('avatar', 'cn-1-inch')).toBeUndefined()
  })
})
