import { describe, expect, it } from 'vitest'

import { CONFIG_SCHEMA_VERSION, createDefaultConfig } from '../types/config'
import { isHexColor, normalizeConfig, validateConfig } from './config-schema'

describe('normalizeConfig', () => {
  it('fills defaults for an empty payload', () => {
    const { config, warnings } = normalizeConfig({})
    expect(config).toEqual(createDefaultConfig())
    expect(warnings).toEqual([])
  })

  it('never throws on garbage input', () => {
    for (const input of [null, undefined, 42, 'text', [], true]) {
      const { config } = normalizeConfig(input)
      expect(validateConfig(config).ok).toBe(true)
    }
  })

  it('drops unknown and unsupported layout params', () => {
    const { config, warnings } = normalizeConfig({
      layoutParams: { ratio: 1.5, flag: true, name: 'x', nested: { a: 1 }, list: [1, 2] },
    })
    expect(config.layoutParams).toEqual({ ratio: 1.5, flag: true, name: 'x' })
    expect(warnings.some((w) => w.field === 'layoutParams.nested')).toBe(true)
    expect(warnings.some((w) => w.field === 'layoutParams.list')).toBe(true)
  })

  it('clamps style values into sane ranges', () => {
    const { config } = normalizeConfig({
      style: { gap: -50, padding: 1e9, radius: 3.7, borderWidth: 9999 },
    })
    expect(config.style.gap).toBe(0)
    expect(config.style.padding).toBeLessThanOrEqual(2048)
    expect(config.style.radius).toBe(4)
    expect(config.style.borderWidth).toBe(256)
  })

  it('rejects invalid colours and reports them', () => {
    const { config, warnings } = normalizeConfig({
      style: { borderColor: 'red' },
      background: { kind: 'solid', color: 'rgb(1,2,3)' },
    })
    expect(config.style.borderColor).toBe('#000000')
    expect(config.background).toEqual({ kind: 'solid', color: '#ffffff' })
    expect(warnings.length).toBeGreaterThanOrEqual(2)
  })

  it('keeps transparent and blur backgrounds', () => {
    expect(normalizeConfig({ background: { kind: 'transparent' } }).config.background).toEqual({
      kind: 'transparent',
    })
    expect(normalizeConfig({ background: { kind: 'blur-sample', amount: 250 } }).config.background).toEqual({
      kind: 'blur-sample',
      amount: 100,
    })
  })

  it('falls back on unknown background kinds', () => {
    const { config, warnings } = normalizeConfig({ background: { kind: 'hologram' } })
    expect(config.background).toEqual({ kind: 'solid', color: '#ffffff' })
    expect(warnings.some((w) => w.reason === 'unknown-kind')).toBe(true)
  })

  it('stamps the current schema version and flags newer payloads', () => {
    expect(normalizeConfig({ version: 1 }).config.version).toBe(CONFIG_SCHEMA_VERSION)
    const { warnings } = normalizeConfig({ version: CONFIG_SCHEMA_VERSION + 1 })
    expect(warnings.some((w) => w.field === 'version')).toBe(true)
  })

  it('clamps the batch count to the product limit', () => {
    expect(normalizeConfig({ count: 999 }).config.count).toBe(30)
    expect(normalizeConfig({ count: 0 }).config.count).toBe(1)
  })

  it('normalises string seeds deterministically', () => {
    const a = normalizeConfig({ seed: 'a3f9c21b' }).config.seed
    const b = normalizeConfig({ seed: 'a3f9c21b' }).config.seed
    expect(a).toBe(b)
    expect(a).toBe(0xa3f9c21b)
  })
})

describe('validateConfig', () => {
  it('accepts the default config', () => {
    expect(validateConfig(createDefaultConfig())).toEqual({ ok: true, problems: [] })
  })

  it('rejects an output above the hard limit', () => {
    const config = createDefaultConfig({ output: { width: 8192, height: 8192 } })
    const result = validateConfig(config)
    expect(result.ok).toBe(false)
    expect(result.problems.join()).toContain('4096')
  })

  it('rejects an impossible seed or count', () => {
    expect(validateConfig(createDefaultConfig({ seed: -1 })).ok).toBe(false)
    expect(validateConfig(createDefaultConfig({ count: 0 })).ok).toBe(false)
    expect(validateConfig(createDefaultConfig({ count: 2.5 })).ok).toBe(false)
  })
})

describe('isHexColor', () => {
  it('accepts 3, 6 and 8 digit hex', () => {
    for (const value of ['#fff', '#FFFFFF', '#12345678']) expect(isHexColor(value)).toBe(true)
  })

  it('rejects named colours and malformed values', () => {
    for (const value of ['red', '#ff', '#ggg', ''] as const) expect(isHexColor(value)).toBe(false)
    expect(isHexColor(12)).toBe(false)
  })
})

describe('schema v2 migration', () => {
  it('fills spacing units and safe area for a v1 payload', () => {
    // A v1 config had no gapUnit/paddingUnit/safeArea fields at all.
    const v1 = {
      version: 1,
      layoutId: 'heart',
      output: { width: 1440, height: 2560 },
      style: { gap: 12, padding: 40, radius: 8, borderWidth: 2, borderColor: '#112233', shadow: true },
      seed: 42,
      count: 3,
      allowDuplicate: false,
      fit: 'cover',
    }
    const { config, warnings } = normalizeConfig(v1)

    expect(config.version).toBe(CONFIG_SCHEMA_VERSION)
    expect(config.style.gapUnit).toBe('px')
    expect(config.style.paddingUnit).toBe('px')
    expect(config.safeArea).toEqual({ top: 0, right: 0, bottom: 0, left: 0 })
    // Values that existed in v1 must survive untouched.
    expect(config.style.gap).toBe(12)
    expect(config.style.padding).toBe(40)
    expect(config.layoutId).toBe('heart')
    expect(warnings.some((warning) => warning.field === 'version')).toBe(false)
  })

  it('keeps percentage units only when valid', () => {
    expect(normalizeConfig({ style: { gap: 5, gapUnit: '%' } }).config.style.gapUnit).toBe('%')
    expect(normalizeConfig({ style: { gap: 5, gapUnit: 'em' } }).config.style.gapUnit).toBe('px')
    expect(normalizeConfig({ style: { padding: 5, paddingUnit: 'rem' } }).config.style.paddingUnit).toBe('px')
  })

  it('normalises and clamps the safe area', () => {
    const { config } = normalizeConfig({ safeArea: { top: 10.4, right: -5, bottom: 1e9, left: 'x' } })
    expect(config.safeArea).toEqual({ top: 10, right: 0, bottom: Math.floor(4096 / 2), left: 0 })
  })

  it('reports a non-object safe area', () => {
    const { config, warnings } = normalizeConfig({ safeArea: 'nope' })
    expect(config.safeArea).toEqual({ top: 0, right: 0, bottom: 0, left: 0 })
    expect(warnings.some((warning) => warning.field === 'safeArea')).toBe(true)
  })

  it('rejects a safe area that consumes the canvas', () => {
    const config = createDefaultConfig({
      output: { width: 200, height: 200 },
      safeArea: { top: 0, right: 150, bottom: 0, left: 60 },
    })
    expect(validateConfig(config).ok).toBe(false)
  })
})
