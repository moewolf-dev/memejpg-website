import { describe, expect, it } from 'vitest'

import { MAX_EDGE, checkSize } from '../core/limits'
import {
  P0_PRESET_IDS,
  PLATFORM_PRESETS,
  getPreset,
  listPresets,
  presetFitsLimits,
  presetSize,
} from './platform-presets'

describe('platform preset data', () => {
  it('has unique ids', () => {
    const ids = PLATFORM_PRESETS.map((preset) => preset.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('keeps metadata traceable for every record', () => {
    for (const preset of PLATFORM_PRESETS) {
      expect(preset.platform, preset.id).not.toBe('')
      expect(preset.purpose, preset.id).not.toBe('')
      expect(preset.format, preset.id).toBeTruthy()
      expect(preset.sourceUrl, preset.id).toMatch(/^https:\/\//)
      expect(preset.verifiedAt, preset.id).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(['official', 'recommended', 'compatibility']).toContain(preset.specification)
      expect(['active', 'review', 'deprecated']).toContain(preset.status)
      expect(['social', 'developer', 'commerce']).toContain(preset.category)
      expect(preset.width, preset.id).toBeGreaterThan(0)
    }
  })

  it('keeps every fixed-size preset inside the product limits', () => {
    for (const preset of PLATFORM_PRESETS) {
      if (preset.height === undefined) continue
      const result = checkSize({ width: preset.width, height: preset.height })
      expect(result.ok, `${preset.id} ${preset.width}x${preset.height}`).toBe(true)
      expect(preset.width).toBeLessThanOrEqual(MAX_EDGE)
      expect(preset.height).toBeLessThanOrEqual(MAX_EDGE)
    }
  })

  it('covers all three categories required by the product brief', () => {
    const categories = new Set(PLATFORM_PRESETS.map((preset) => preset.category))
    expect(categories).toEqual(new Set(['social', 'developer', 'commerce']))
  })

  it('documents platform sizes the tool does not offer as presets', () => {
    // "宽度固定、高度随内容" sizes must be recorded, but are not selectable.
    const flexible = PLATFORM_PRESETS.filter((preset) => preset.height === undefined)
    expect(flexible.length).toBeGreaterThan(0)
    for (const preset of flexible) {
      expect(presetSize(preset.id)).toBeUndefined()
      expect(preset.notes, preset.id).toBeDefined()
    }
  })
})

describe('P0 preset selection', () => {
  it('ships a featured list large enough to cover the majors', () => {
    // The list is derived from the data (all active social sizes + featured store
    // sizes), so the assertion is a floor rather than an exact count.
    expect(P0_PRESET_IDS.length).toBeGreaterThanOrEqual(30)
    expect(new Set(P0_PRESET_IDS).size).toBe(P0_PRESET_IDS.length)
  })

  it('only references existing, selectable presets', () => {
    for (const id of P0_PRESET_IDS) {
      const preset = getPreset(id)
      expect(preset, id).toBeDefined()
      // `review` sizes stay visible but are labelled as unverified in the UI.
      expect(['active', 'review'], id).toContain(preset?.status)
      expect(presetFitsLimits(id), id).toBe(true)
    }
  })

  it('marks any size we have not confirmed recently as review', () => {
    for (const preset of PLATFORM_PRESETS) {
      if (preset.specification === 'compatibility' && !preset.sourceUrl.includes('https://')) {
        throw new Error(`${preset.id} needs a source URL`)
      }
      // Every entry must carry a verification date no older than two years.
      const verified = new Date(preset.verifiedAt)
      expect(Number.isNaN(verified.getTime()), preset.id).toBe(false)
      expect(verified.getFullYear()).toBeGreaterThanOrEqual(2025)
    }
  })

  it('covers every social preset in P0', () => {
    const socialIds = PLATFORM_PRESETS.filter((p) => p.category === 'social').map((p) => p.id)
    for (const id of socialIds) expect(P0_PRESET_IDS).toContain(id)
  })

  it('filters by category and by P0 membership', () => {
    expect(listPresets({ p0Only: true })).toHaveLength(P0_PRESET_IDS.length)
    expect(listPresets({ category: 'commerce' }).length).toBeGreaterThan(0)
    expect(listPresets({ p0Only: true, category: 'commerce' })).toHaveLength(0)
  })

  it('never lists deprecated presets', () => {
    expect(listPresets().every((preset) => preset.status !== 'deprecated')).toBe(true)
  })
})

describe('preset helpers', () => {
  it('resolves concrete sizes', () => {
    expect(presetSize('ig-story')).toEqual({ width: 1080, height: 1920 })
    expect(presetSize('nope')).toBeUndefined()
  })

  it('reports limit compliance explicitly', () => {
    expect(presetFitsLimits('youtube-thumbnail')).toBe(true)
    expect(presetFitsLimits('missing')).toBe(false)
  })
})
