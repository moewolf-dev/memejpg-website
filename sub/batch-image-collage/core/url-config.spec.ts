import { describe, expect, it } from 'vitest'

import { CONFIG_SCHEMA_VERSION, createDefaultConfig, type CollageConfig } from '../types/config'
import { normalizeConfig } from './config-schema'
import {
  SHARE_KEYS,
  SHARE_QUERY_MAX_LENGTH,
  buildShareQuery,
  decodeConfig,
  encodeConfig,
  stripConfigParams,
} from './url-config'
import { RandomSource, formatSeed } from './random'

function customisedConfig(): CollageConfig {
  return createDefaultConfig({
    layoutId: 'heart',
    output: { width: 1440, height: 2560, presetId: 'ig-story' },
    background: { kind: 'linear-gradient', from: '#ff0000', to: '#0000ff', angle: 45 },
    style: { gap: 12, gapUnit: 'px', padding: 40, paddingUnit: 'px', radius: 8, borderWidth: 4, borderColor: '#112233', shadow: true },
    fit: 'contain',
    seed: 0xa3f9c21b,
    count: 12,
    allowDuplicate: true,
    layoutParams: { density: 6, rotate: true, mode: 'outline' },
  })
}

describe('encodeConfig', () => {
  it('always emits the schema version and omits defaults', () => {
    expect(encodeConfig(createDefaultConfig())).toBe(`v=${CONFIG_SCHEMA_VERSION}`)
  })

  it('uses short whitelisted keys only', () => {
    const query = encodeConfig(customisedConfig())
    const keys = Array.from(new URLSearchParams(query).keys())
    for (const key of keys) {
      expect(SHARE_KEYS).toContain(key)
    }
  })

  it('is stable for the same config', () => {
    const config = customisedConfig()
    expect(encodeConfig(config)).toBe(encodeConfig(config))
  })

  it('never serialises file names, paths or image backgrounds', () => {
    const config = createDefaultConfig({
      background: { kind: 'image', assetId: 'local:photo-123.png', opacity: 1 },
    })
    const query = encodeConfig(config)
    expect(query).not.toContain('photo')
    expect(query).not.toContain('.png')
    expect(query).not.toContain('bg=image')
  })

  it('drops layout params instead of exceeding the length cap', () => {
    const big: Record<string, number> = {}
    for (let i = 0; i < 400; i += 1) big[`param${i}`] = i
    const query = encodeConfig(createDefaultConfig({ layoutParams: big }))
    expect(query.length).toBeLessThanOrEqual(SHARE_QUERY_MAX_LENGTH)
    expect(query).not.toContain('lp=')
  })
})

describe('decodeConfig', () => {
  it('round-trips a customised config', () => {
    const config = customisedConfig()
    const decoded = decodeConfig(encodeConfig(config))
    expect(decoded.config).toEqual(normalizeConfig(config).config)
    expect(decoded.warnings).toEqual([])
  })

  it('round-trips 200 generated configs', () => {
    const source = new RandomSource(20261201)
    const layouts = ['free-grid', 'nine-grid', 'spiral', 'heart', 'triangle']

    for (let i = 0; i < 200; i += 1) {
      const config = createDefaultConfig({
        layoutId: layouts[source.nextInt(layouts.length)],
        output: { width: 100 + source.nextInt(3900), height: 100 + source.nextInt(3900) },
        seed: source.nextInt(0xffffffff),
        count: 1 + source.nextInt(30),
        allowDuplicate: source.next() > 0.5,
        fit: source.next() > 0.5 ? 'cover' : 'contain',
        style: {
          gap: source.nextInt(64),
          gapUnit: source.next() > 0.5 ? 'px' : '%',
          padding: source.nextInt(128),
          paddingUnit: source.next() > 0.5 ? 'px' : '%',
          radius: source.nextInt(32),
          borderWidth: source.nextInt(8),
          borderColor: '#0a0b0c',
          shadow: source.next() > 0.5,
        },
        background: { kind: 'solid', color: '#123456' },
        layoutParams: { density: source.nextInt(10), rotate: source.next() > 0.5 },
      })
      const query = encodeConfig(config)
      expect(query.length).toBeLessThanOrEqual(SHARE_QUERY_MAX_LENGTH)
      expect(decodeConfig(query).config, `iteration ${i}`).toEqual(normalizeConfig(config).config)
    }
  })

  it('accepts a leading question mark', () => {
    const query = `?${encodeConfig(customisedConfig())}`
    expect(decodeConfig(query).config.layoutId).toBe('heart')
  })

  it('returns defaults for an empty or unknown query', () => {
    expect(decodeConfig('').config).toEqual(createDefaultConfig())
    expect(decodeConfig('utm_source=x&ref=y').config).toEqual(createDefaultConfig())
  })

  it('degrades invalid values with warnings instead of throwing', () => {
    const decoded = decodeConfig('v=1&l=heart&w=abc&s=zzz&bg=solid:not-a-color&lp=broken')
    expect(decoded.config.layoutId).toBe('heart')
    expect(decoded.config.background).toEqual({ kind: 'solid', color: '#ffffff' })
    expect(decoded.warnings.length).toBeGreaterThan(0)
  })

  it('clamps oversized output instead of accepting it', () => {
    const decoded = decodeConfig('v=1&w=8192&h=8192')
    expect(decoded.config.output.width).toBeLessThanOrEqual(4096)
    expect(decoded.config.output.height).toBeLessThanOrEqual(4096)
    expect(decoded.warnings.some((w) => w.field.startsWith('output'))).toBe(true)
  })

  it('warns when the link was written by a newer schema', () => {
    const decoded = decodeConfig('v=99&l=heart')
    expect(decoded.warnings.some((w) => w.reason.startsWith('newer-than-supported'))).toBe(true)
  })

  it('keeps the seed reproducible through a link', () => {
    const config = createDefaultConfig({ seed: 0xdeadbeef })
    const query = encodeConfig(config)
    expect(query).toContain(formatSeed(0xdeadbeef))
    expect(decodeConfig(query).config.seed).toBe(0xdeadbeef)
  })
})

describe('stripConfigParams', () => {
  it('removes every share key but keeps unrelated params', () => {
    const query = `?${encodeConfig(customisedConfig())}&utm_source=x&lang=zh`
    const stripped = stripConfigParams(query)
    expect(stripped).toBe('?utm_source=x&lang=zh')
  })

  it('returns an empty string when only config params remain', () => {
    expect(stripConfigParams(buildShareQuery(customisedConfig()))).toBe('')
  })
})

describe('share link covers the newer settings', () => {
  it('round-trips animation settings', () => {
    const config = createDefaultConfig({
      animation: { enabled: true, format: 'apng', fps: 15, durationMs: 5000, loop: 3, motion: 'reshuffle' },
    })
    const decoded = decodeConfig(buildShareQuery(config)).config
    expect(decoded.animation).toEqual({
      enabled: true,
      format: 'apng',
      fps: 15,
      durationMs: 5000,
      loop: 3,
      motion: 'reshuffle',
    })
  })

  it('round-trips the filename template', () => {
    const config = createDefaultConfig({ naming: { pattern: '{date}-{index}-{width}x{height}' } })
    expect(decodeConfig(buildShareQuery(config)).config.naming.pattern).toBe('{date}-{index}-{width}x{height}')
  })

  it('keeps default settings out of the link', () => {
    const query = encodeConfig(createDefaultConfig())
    expect(query).not.toContain('a=')
    expect(query).not.toContain('nm=')
  })

  it('still decodes a link written before these fields existed', () => {
    const legacy = 'v=2&l=nine-grid&w=1200&h=900'
    const decoded = decodeConfig(legacy).config
    expect(decoded.layoutId).toBe('nine-grid')
    expect(decoded.animation.enabled).toBe(false)
    expect(decoded.naming.pattern).toBe('{preset}-{layout}-{index}-{width}x{height}')
  })

  it('clamps a hostile animation payload instead of throwing', () => {
    const decoded = decodeConfig('v=2&a=1,gif,999999,-5,999,wat').config
    expect(decoded.animation.fps).toBeLessThanOrEqual(30)
    expect(decoded.animation.durationMs).toBeLessThanOrEqual(10_000)
    expect(decoded.animation.motion).toBe('slide')
  })
})
