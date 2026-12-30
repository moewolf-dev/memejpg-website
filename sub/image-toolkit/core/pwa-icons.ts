import { normalizeHexColor } from './color'
import type { ConfigWarning } from './exif'

export const PWA_ICON_SIZES = [72, 96, 128, 144, 152, 192, 384, 512] as const
export const PWA_MASKABLE_SAFE_ZONE_PERCENT = 10

export interface PwaIconsConfig {
  maskable: boolean
  background: string
}

export const DEFAULT_PWA_ICONS_CONFIG: PwaIconsConfig = { maskable: true, background: '#ffffff' }

export function normalizePwaIconsConfig(
  input: unknown,
  base: PwaIconsConfig = DEFAULT_PWA_ICONS_CONFIG,
): { config: PwaIconsConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.maskable !== undefined) {
    if (typeof patch.maskable === 'boolean') config.maskable = patch.maskable
    else warnings.push({ field: 'maskable', reason: 'expected-boolean' })
  }
  if (patch.background !== undefined) {
    const color = normalizeHexColor(patch.background)
    if (color) config.background = color
    else warnings.push({ field: 'background', reason: 'expected-hex-color' })
  }
  return { config, warnings }
}

export interface PwaIconPlanItem {
  size: number
  purpose: 'any' | 'maskable'
  src: string
}

export function pwaMaskableLayout(size: number): { inset: number; inner: number } {
  const inset = Math.round((size * PWA_MASKABLE_SAFE_ZONE_PERCENT) / 100)
  return { inset, inner: size - inset * 2 }
}

export function pwaIconPlan(config: PwaIconsConfig): PwaIconPlanItem[] {
  const plan: PwaIconPlanItem[] = PWA_ICON_SIZES.map((size) => ({
    size,
    purpose: 'any',
    src: `icons/icon-${size}x${size}.png`,
  }))
  if (config.maskable) {
    for (const size of PWA_ICON_SIZES) {
      plan.push({ size, purpose: 'maskable', src: `icons/icon-maskable-${size}x${size}.png` })
    }
  }
  return plan
}

export interface PwaManifest extends Record<string, unknown> {
  name: string
  short_name: string
  start_url: string
  display: 'standalone'
  background_color: string
  theme_color: string
  icons: Array<{ src: string; sizes: string; type: 'image/png'; purpose: 'any' | 'maskable' }>
}

export function buildPwaManifest(name: string, config: PwaIconsConfig): PwaManifest {
  const clean = name.trim() || 'PWA'
  return {
    name: clean,
    short_name: clean.slice(0, 12),
    start_url: '/',
    display: 'standalone',
    background_color: config.background,
    theme_color: config.background,
    icons: pwaIconPlan(config).map((item) => ({
      src: item.src,
      sizes: `${item.size}x${item.size}`,
      type: 'image/png',
      purpose: item.purpose,
    })),
  }
}
