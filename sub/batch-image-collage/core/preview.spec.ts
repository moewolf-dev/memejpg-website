import { describe, expect, it } from 'vitest'

import { createDefaultConfig, type CollageConfig } from '../types/config'
import { RandomSource } from './random'
import { getLayout, listLayouts } from './layouts'
import type { Slot } from '../types/layout'
import { DEFAULT_PREVIEW_EDGE, affectsPreview, previewConfig, previewScale, scaleStyle } from './preview'

describe('previewScale', () => {
  it('keeps a canvas that already fits', () => {
    expect(previewScale({ width: 320, height: 240 }, 480)).toEqual({ factor: 1, width: 320, height: 240 })
  })

  it('scales the longest edge down to the cap', () => {
    expect(previewScale({ width: 1920, height: 1080 }, 480)).toEqual({ factor: 0.25, width: 480, height: 270 })
    expect(previewScale({ width: 1080, height: 1920 }, 480)).toEqual({ factor: 0.25, width: 270, height: 480 })
  })

  it('preserves the aspect ratio for awkward sizes', () => {
    const scale = previewScale({ width: 4096, height: 4096 }, DEFAULT_PREVIEW_EDGE)
    expect(scale).toEqual({ factor: 480 / 4096, width: 480, height: 480 })
  })

  it('never produces a zero dimension', () => {
    const scale = previewScale({ width: 4096, height: 1 }, 480)
    expect(scale.height).toBeGreaterThanOrEqual(1)
  })

  it('tolerates degenerate input', () => {
    expect(previewScale({ width: 0, height: 0 }, 480)).toEqual({ factor: 1, width: 1, height: 1 })
    expect(previewScale({ width: 100, height: 100 }, 0).factor).toBe(1)
  })
})

describe('scaleStyle', () => {
  it('scales every pixel value by the factor', () => {
    const style = { gap: 8, gapUnit: 'px' as const, padding: 24, paddingUnit: 'px' as const, radius: 12, borderWidth: 4, borderColor: '#000000', shadow: true }
    expect(scaleStyle(style, 0.25)).toMatchObject({ gap: 2, padding: 6, radius: 3, borderWidth: 1 })
  })

  it('keeps colours and flags untouched', () => {
    const style = { gap: 8, gapUnit: 'px' as const, padding: 24, paddingUnit: 'px' as const, radius: 12, borderWidth: 0, borderColor: '#abcdef', shadow: false }
    const scaled = scaleStyle(style, 0.1)
    expect(scaled.borderColor).toBe('#abcdef')
    expect(scaled.shadow).toBe(false)
  })

  it('never returns negative values', () => {
    const scaled = scaleStyle(
      { gap: -5, gapUnit: 'px', padding: -1, paddingUnit: 'px', radius: -3, borderWidth: -2, borderColor: '#000', shadow: false },
      0.5,
    )
    expect(scaled).toMatchObject({ gap: 0, padding: 0, radius: 0, borderWidth: 0 })
  })
})

describe('previewConfig', () => {
  it('returns an equivalent copy when no downscale is needed', () => {
    const config = createDefaultConfig({ output: { width: 240, height: 240 } })
    const preview = previewConfig(config, 480)
    expect(preview.output).toEqual({ width: 240, height: 240 })
    expect(preview).not.toBe(config)
  })

  it('preserves the selected preset id', () => {
    const config = createDefaultConfig({ output: { width: 1440, height: 2560, presetId: 'ig-story' } })
    const preview = previewConfig(config, 480)
    expect(preview.output.presetId).toBe('ig-story')
    expect(preview.output.height).toBe(480)
  })

  it('keeps layout, seed and background untouched', () => {
    const config = createDefaultConfig({ layoutId: 'heart', seed: 7, background: { kind: 'transparent' } })
    const preview = previewConfig(config, 480)
    expect(preview.layoutId).toBe('heart')
    expect(preview.seed).toBe(7)
    expect(preview.background).toEqual({ kind: 'transparent' })
  })
})

describe('affectsPreview', () => {
  it('ignores fields the preview does not render', () => {
    const config = createDefaultConfig()
    expect(affectsPreview(config, { ...config, count: 5 })).toBe(false)
    expect(affectsPreview(config, { ...config, allowDuplicate: true })).toBe(false)
  })

  it('detects layout, seed, size and style changes', () => {
    const config = createDefaultConfig()
    expect(affectsPreview(config, { ...config, layoutId: 'spiral' })).toBe(true)
    expect(affectsPreview(config, { ...config, seed: 99 })).toBe(true)
    expect(affectsPreview(config, { ...config, output: { width: 800, height: 800 } })).toBe(true)
    expect(affectsPreview(config, { ...config, style: { ...config.style, gap: 20 } })).toBe(true)
    expect(affectsPreview(config, { ...config, background: { kind: 'transparent' } })).toBe(true)
  })
})

/* ------------------------------------------------------------------ */
/* Composition invariance: the real promise of F-01                    */
/* ------------------------------------------------------------------ */

function slotsFor(config: CollageConfig, count: number): Slot[] {
  const layout = getLayout(config.layoutId)
  if (!layout) throw new Error(`unknown layout: ${config.layoutId}`)
  return layout.compute({
    width: config.output.width,
    height: config.output.height,
    count,
    params: config.layoutParams,
    random: new RandomSource(config.seed),
    gap: config.style.gap,
    padding: config.style.padding,
  })
}

describe('preview composition invariance', () => {
  const CANVASES = [
    { width: 1080, height: 1080 },
    { width: 1440, height: 2560 },
    { width: 2560, height: 1440 },
  ]

  it.each(listLayouts())('$id scales linearly from preview to full size', (layout) => {
    for (const canvas of CANVASES) {
      const full = createDefaultConfig({
        layoutId: layout.id,
        output: canvas,
        seed: 1234,
        style: { gap: 16, gapUnit: 'px', padding: 32, paddingUnit: 'px', radius: 12, borderWidth: 4, borderColor: '#000000', shadow: false },
      })
      const preview = previewConfig(full, 480)
      const factor = preview.output.width / full.output.width

      const fullSlots = slotsFor(full, 9)
      const previewSlots = slotsFor(preview, 9)

      expect(previewSlots.length, layout.id).toBe(fullSlots.length)
      for (let index = 0; index < fullSlots.length; index += 1) {
        const a = fullSlots[index]
        const b = previewSlots[index]
        // Compare in preview space: the full-size slot multiplied by the factor
        // must land on the preview slot. Rounding of style values costs at most
        // ~1 preview pixel per edge.
        expect(Math.abs(b.x - a.x * factor), `${layout.id}#${index}.x`).toBeLessThanOrEqual(2)
        expect(Math.abs(b.y - a.y * factor), `${layout.id}#${index}.y`).toBeLessThanOrEqual(2)
        expect(Math.abs(b.width - a.width * factor), `${layout.id}#${index}.w`).toBeLessThanOrEqual(2)
        expect(Math.abs(b.height - a.height * factor), `${layout.id}#${index}.h`).toBeLessThanOrEqual(2)
      }
    }
  })

  it('keeps the preview cheap enough to feel instant', () => {
    const preview = previewConfig(createDefaultConfig({ output: { width: 4096, height: 4096 } }), 480)
    const previewPixels = preview.output.width * preview.output.height
    expect(previewPixels).toBeLessThanOrEqual(480 * 480)
    // 4096x4096 is ~16.8 Mpx, so the preview is ~70x cheaper.
    expect(previewPixels * 40).toBeLessThan(4096 * 4096)
  })
})
