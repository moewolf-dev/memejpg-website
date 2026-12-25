import { describe, expect, it } from 'vitest'

import { applyFitConfigPatch, createDefaultConfig } from './config'

describe('fit config', () => {
  it('gives document tools the 1-inch preset at 300 DPI', () => {
    const config = createDefaultConfig('document')
    expect(config.presetId).toBe('cn-1-inch')
    expect(config.width).toBe(295)
    expect(config.height).toBe(413)
    expect(config.dpi).toBe(300)
  })

  it('gives avatar tools a square default', () => {
    const config = createDefaultConfig('avatar')
    expect(config.presetId).toBe('instagram')
    expect(config.width).toBe(config.height)
    expect(config.width).toBe(320)
  })

  it('derives pixel dimensions from a document preset', () => {
    const current = createDefaultConfig('document')
    const result = applyFitConfigPatch('document', current, { presetId: 'passport-us' })
    expect(result.config.width).toBe(600)
    expect(result.config.height).toBe(600)
    expect(result.warnings).toEqual([])
  })

  it('adopts a document preset default DPI when the patch has no DPI', () => {
    const current = createDefaultConfig('document')
    const result = applyFitConfigPatch('document', current, { presetId: 'cn-id-card' })
    expect(result.config.dpi).toBe(350)
    expect(result.config.width).toBe(358)
    expect(result.config.height).toBe(441)
  })

  it('lets an explicit DPI win over the preset default', () => {
    const current = createDefaultConfig('document')
    const result = applyFitConfigPatch('document', current, { presetId: 'cn-id-card', dpi: 300 })
    expect(result.config.dpi).toBe(300)
    expect(result.config.width).toBe(307)
    expect(result.config.height).toBe(378)
  })

  it('recalculates a preset when DPI changes', () => {
    const current = createDefaultConfig('document')
    const result = applyFitConfigPatch('document', current, { dpi: 600 })
    expect(result.config.width).toBe(591)
    expect(result.config.height).toBe(827)
  })

  it('lets explicit custom dimensions win without losing the preset choice', () => {
    const current = createDefaultConfig('document')
    const result = applyFitConfigPatch('document', current, { presetId: 'custom', width: 800, height: 1200 })
    expect(result.config.presetId).toBe('custom')
    expect(result.config.width).toBe(800)
    expect(result.config.height).toBe(1200)
  })

  it('keeps avatars square when only one side is supplied', () => {
    const current = createDefaultConfig('avatar')
    const result = applyFitConfigPatch('avatar', current, { width: 640 })
    expect(result.config.width).toBe(640)
    expect(result.config.height).toBe(640)
  })

  it('clamps oversized output and emits a warning', () => {
    const current = createDefaultConfig('avatar')
    const result = applyFitConfigPatch('avatar', current, { width: 9000 })
    expect(result.config.width).toBe(4096)
    expect(result.config.height).toBe(4096)
    expect(result.warnings.some((warning) => warning.field === 'size')).toBe(true)
  })

  it('clamps zero and negative sizes to 1 px with a warning', () => {
    const avatar = createDefaultConfig('avatar')
    const zero = applyFitConfigPatch('avatar', avatar, { width: 0 })
    expect(zero.config.width).toBe(1)
    expect(zero.config.height).toBe(1)
    expect(zero.warnings.some((warning) => warning.field === 'size')).toBe(true)

    const document = createDefaultConfig('document')
    const negative = applyFitConfigPatch('document', document, { presetId: 'custom', width: -5, height: 413 })
    expect(negative.config.width).toBe(1)
    expect(negative.config.height).toBe(413)
    expect(negative.warnings.some((warning) => warning.field === 'size')).toBe(true)
  })

  it('forces transparent off for JPEG', () => {
    const current = createDefaultConfig('avatar')
    const png = applyFitConfigPatch('avatar', current, { transparent: true })
    expect(png.config.transparent).toBe(true)
    const jpeg = applyFitConfigPatch('avatar', png.config, { format: 'image/jpeg' })
    expect(jpeg.config.transparent).toBe(false)
  })

  it('rejects unknown presets without corrupting the current config', () => {
    const current = createDefaultConfig('document')
    const result = applyFitConfigPatch('document', current, { presetId: 'not-real' })
    expect(result.config.presetId).toBe('cn-1-inch')
    expect(result.config.width).toBe(295)
    expect(result.warnings).toContainEqual({ field: 'presetId', reason: 'unknown-preset' })
  })

  it('clamps quality and ignores invalid colours', () => {
    const current = createDefaultConfig('avatar')
    const result = applyFitConfigPatch('avatar', current, { quality: 4, background: 'red' })
    expect(result.config.quality).toBe(1)
    expect(result.config.background).toBe('#ffffff')
    expect(result.warnings.map((warning) => warning.field)).toEqual(['quality', 'background'])
  })
})
