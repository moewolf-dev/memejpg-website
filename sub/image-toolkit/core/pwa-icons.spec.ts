import { describe, expect, it } from 'vitest'

import { buildPwaManifest, DEFAULT_PWA_ICONS_CONFIG, normalizePwaIconsConfig, PWA_ICON_SIZES, pwaIconPlan, pwaMaskableLayout } from './pwa-icons'

describe('pwa-icons config and plan', () => {
  it('normalizes maskable/background and warns on invalid fields', () => {
    expect(normalizePwaIconsConfig({ maskable: false, background: '#AbCdEf' })).toEqual({
      config: { maskable: false, background: '#abcdef' },
      warnings: [],
    })
    expect(normalizePwaIconsConfig({ maskable: 'yes', background: 'bad' })).toEqual({
      config: DEFAULT_PWA_ICONS_CONFIG,
      warnings: [
        { field: 'maskable', reason: 'expected-boolean' },
        { field: 'background', reason: 'expected-hex-color' },
      ],
    })
    expect(normalizePwaIconsConfig([])).toEqual({
      config: DEFAULT_PWA_ICONS_CONFIG,
      warnings: [{ field: 'config', reason: 'expected-object' }],
    })
  })

  it('plans eight PNG sizes and optional maskable variants with explicit paths', () => {
    const full = pwaIconPlan(DEFAULT_PWA_ICONS_CONFIG)
    expect(PWA_ICON_SIZES).toEqual([72, 96, 128, 144, 152, 192, 384, 512])
    expect(full).toHaveLength(16)
    expect(full.slice(0, 8).every((item) => item.purpose === 'any' && item.src === `icons/icon-${item.size}x${item.size}.png`)).toBe(true)
    expect(full.slice(8).every((item) => item.purpose === 'maskable' && item.src === `icons/icon-maskable-${item.size}x${item.size}.png`)).toBe(true)
    expect(pwaIconPlan({ maskable: false, background: '#ffffff' })).toHaveLength(8)
    expect(pwaIconPlan({ maskable: false, background: '#ffffff' }).every((item) => item.purpose === 'any')).toBe(true)
  })

  it('defines the maskable safe zone as a central 80% square (10% inset per side)', () => {
    expect(pwaMaskableLayout(72)).toEqual({ inset: 7, inner: 58 })
    expect(pwaMaskableLayout(512)).toEqual({ inset: 51, inner: 410 })
    for (const size of PWA_ICON_SIZES) {
      const { inset, inner } = pwaMaskableLayout(size)
      expect(inner + inset * 2).toBe(size)
      expect(inset).toBe(Math.round(size * 0.1))
    }
  })
})

describe('buildPwaManifest', () => {
  it('writes deterministic manifest fields, sizes, paths and purposes', () => {
    const manifest = buildPwaManifest('  My App Icon File  ', { maskable: true, background: '#112233' })
    expect(manifest).toMatchObject({
      name: 'My App Icon File',
      short_name: 'My App Icon ',
      start_url: '/',
      display: 'standalone',
      background_color: '#112233',
      theme_color: '#112233',
    })
    expect(manifest.icons).toHaveLength(16)
    expect(manifest.icons[0]).toEqual({ src: 'icons/icon-72x72.png', sizes: '72x72', type: 'image/png', purpose: 'any' })
    expect(manifest.icons[8]).toEqual({ src: 'icons/icon-maskable-72x72.png', sizes: '72x72', type: 'image/png', purpose: 'maskable' })
    expect(manifest.icons[15]).toEqual({ src: 'icons/icon-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' })
    expect(buildPwaManifest('', { maskable: false, background: '#ffffff' })).toMatchObject({ name: 'PWA', short_name: 'PWA' })
    expect(buildPwaManifest('', { maskable: false, background: '#ffffff' }).icons).toHaveLength(8)
  })
})
