import { describe, expect, it } from 'vitest'

import { COLLAGE_LOCALES, collageMessages } from './messages'

/**
 * K-38: the i18n invariants that must hold for every locale.
 * The Node-based `npm run i18n:check` enforces the same rules in CI; this suite
 * keeps them in the normal unit-test run and documents intent.
 */

function flatten(value: unknown, prefix = '', out = new Map<string, string>()): Map<string, string> {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      flatten(child, prefix === '' ? key : `${prefix}.${key}`, out)
    }
    return out
  }
  out.set(prefix, String(value))
  return out
}

const reference = flatten(collageMessages.en)

/** Keys the view renders; a rename would break the page silently. */
const REQUIRED_KEYS = [
  'collage.title',
  'collage.subtitle',
  'collage.input.title',
  'collage.input.pickFiles',
  'collage.input.pickFolder',
  'collage.input.acceptedOne',
  'collage.input.acceptedMany',
  'collage.input.skipped',
  'collage.input.empty',
  'collage.layout.title',
  'collage.layout.count',
  'collage.output.title',
  'collage.output.preset',
  'collage.output.width',
  'collage.output.height',
  'collage.output.background',
  'collage.output.none',
  'collage.output.gap',
  'collage.output.padding',
  'collage.output.radius',
  'collage.output.allowDuplicate',
  'collage.output.format',
  'collage.output.count',
  'collage.action.generate',
  'collage.action.cancel',
  'collage.action.download',
  'collage.action.downloadAll',
  'collage.action.reset',
  'collage.limits.note',
  'collage.error.title',
  'collage.error.code',
  'collage.automation.open',
  'collage.automation.title',
  'collage.automation.capabilities',
  'collage.automation.methods',
  'collage.automation.playwright',
]

describe('locale coverage', () => {
  it('ships the eight locales the product promises', () => {
    expect(COLLAGE_LOCALES).toEqual(['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'])
    for (const locale of COLLAGE_LOCALES) {
      expect(collageMessages[locale], locale).toBeDefined()
    }
  })

  it('has the same key set in every locale', () => {
    for (const locale of COLLAGE_LOCALES) {
      const flat = flatten(collageMessages[locale])
      expect([...flat.keys()].sort(), locale).toEqual([...reference.keys()].sort())
    }
  })

  it('covers every key the view renders', () => {
    for (const key of REQUIRED_KEYS) {
      expect(reference.has(key), `en missing ${key}`).toBe(true)
      for (const locale of COLLAGE_LOCALES) {
        expect(flatten(collageMessages[locale]).has(key), `${locale} missing ${key}`).toBe(true)
      }
    }
  })

  it('registers a name for every layout', () => {
    const layoutKeys = [...reference.keys()].filter((key) => key.startsWith('collage.layouts.'))
    expect(layoutKeys).toHaveLength(30)
  })

  it('registers every generation status', () => {
    for (const status of [
      'idle',
      'queued',
      'validating',
      'preparing',
      'rendering',
      'encoding',
      'writing',
      'succeeded',
      'failed',
      'cancelled',
      // RunStatus also has a transient `running` state that the panel renders.
      'running',
    ]) {
      expect(reference.has(`collage.status.${status}`), status).toBe(true)
    }
  })
})

describe('translation quality guards', () => {
  it('has no empty strings', () => {
    for (const locale of COLLAGE_LOCALES) {
      for (const [key, value] of flatten(collageMessages[locale])) {
        expect(value.trim(), `${locale}:${key}`).not.toBe('')
      }
    }
  })

  it('keeps interpolation placeholders intact', () => {
    const placeholders = (text: string) => new Set(Array.from(text.matchAll(/\{(\w+)\}/g), (m) => m[1]))
    for (const locale of COLLAGE_LOCALES) {
      const flat = flatten(collageMessages[locale])
      for (const [key, value] of flat) {
        const expected = placeholders(reference.get(key) ?? '')
        const actual = placeholders(value)
        expect([...actual].sort(), `${locale}:${key}`).toEqual([...expected].sort())
      }
    }
  })

  it('uses no plural pipes (the tool avoids vue-i18n plural syntax)', () => {
    for (const locale of COLLAGE_LOCALES) {
      for (const [key, value] of flatten(collageMessages[locale])) {
        expect(value.includes('|'), `${locale}:${key}`).toBe(false)
      }
    }
  })

  it('does not hard-code the pixel ceiling in prose', () => {
    for (const locale of COLLAGE_LOCALES) {
      const flat = flatten(collageMessages[locale])
      for (const [key, value] of flat) {
        if (!key.startsWith('collage.limits')) continue
        expect(value, `${locale}:${key}`).toContain('{pixels}')
      }
    }
  })

  it('translates the primary headline in every non-English locale', () => {
    for (const locale of COLLAGE_LOCALES.filter((entry) => entry !== 'en')) {
      const title = flatten(collageMessages[locale]).get('collage.title') ?? ''
      expect(title, locale).not.toBe(reference.get('collage.title'))
    }
  })
})

describe('preset format labels', () => {
  it('translates every preset format', async () => {
    const { PLATFORM_PRESETS } = await import('../data/platform-presets')
    const { collageMessages } = await import('./messages')
    const formats = [...new Set(PLATFORM_PRESETS.map((preset) => preset.format))]

    for (const locale of Object.keys(collageMessages) as Array<keyof typeof collageMessages>) {
      const labels = (collageMessages[locale] as { collage: { presetFormat: Record<string, string> } }).collage.presetFormat
      for (const format of formats) {
        expect(labels[format], `${locale}/${format}`).toBeTruthy()
      }
    }
  })
})
