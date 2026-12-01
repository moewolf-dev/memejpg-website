/**
 * Recent configuration persistence (E-08 / F-20).
 *
 * Rules:
 * - never persist binary data, file names or local paths;
 * - an `image` background is reduced to its non-identifying fields, because the
 *   assetId points at a session-local file that will not exist next time;
 * - precedence on load is URL parameters > stored config > defaults (F-20);
 * - corrupted or newer-version payloads are ignored, never fatal.
 */

import { normalizeConfig, type ConfigWarning } from './config-schema'
import { decodeConfig } from './url-config'
import { CONFIG_SCHEMA_VERSION, createDefaultConfig, type CollageConfig } from '../types/config'

export const RECENT_CONFIG_KEY = 'memejpg.collage.recent'

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface StoredConfig {
  version: number
  savedAt: number
  config: unknown
}

/** Copies a config, dropping anything that points at local files. */
export function toPersistable(config: CollageConfig): CollageConfig {
  const background =
    config.background.kind === 'image'
      ? { kind: 'image' as const, assetId: '', opacity: config.background.opacity }
      : config.background

  return {
    ...config,
    background,
    // `presetId` is a public platform id, safe to keep.
    output: { ...config.output },
    style: { ...config.style },
    safeArea: { ...config.safeArea },
    layoutParams: { ...config.layoutParams },
  }
}

export function serializeRecent(config: CollageConfig, now = Date.now()): string {
  const payload: StoredConfig = {
    version: CONFIG_SCHEMA_VERSION,
    savedAt: now,
    config: toPersistable(config),
  }
  return JSON.stringify(payload)
}

export function saveRecent(storage: StorageLike, config: CollageConfig, now = Date.now()): void {
  try {
    storage.setItem(RECENT_CONFIG_KEY, serializeRecent(config, now))
  } catch {
    // Quota or private mode: persistence is a convenience, not a requirement.
  }
}

export interface LoadedRecent {
  config: CollageConfig
  warnings: ConfigWarning[]
}

export function loadRecent(storage: StorageLike): LoadedRecent | null {
  let raw: string | null
  try {
    raw = storage.getItem(RECENT_CONFIG_KEY)
  } catch {
    return null
  }
  if (!raw) return null

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }

  if (!parsed || typeof parsed !== 'object') return null
  const payload = parsed as Partial<StoredConfig>
  if (typeof payload.version !== 'number' || payload.version > CONFIG_SCHEMA_VERSION) return null

  const normalized = normalizeConfig(payload.config)
  return { config: normalized.config, warnings: normalized.warnings }
}

export function clearRecent(storage: StorageLike): void {
  try {
    storage.removeItem(RECENT_CONFIG_KEY)
  } catch {
    // ignore
  }
}

export type ConfigSource = 'url' | 'recent' | 'default'

export interface InitialConfig {
  config: CollageConfig
  source: ConfigSource
  warnings: ConfigWarning[]
}

/**
 * Resolves the config a fresh page load should start from.
 * URL wins because a shared link is an explicit statement of intent; the stored
 * config is only a convenience and must never override it (F-20).
 */
export function resolveInitialConfig(options: {
  search?: string
  storage?: StorageLike | null
}): InitialConfig {
  const { search = '', storage = null } = options

  const fromUrl = decodeConfig(search)
  const urlHasConfig = /[?&](?:v|l|w|h|p|s|n|d|f|g|m|r|b|bc|sh|bg|lp|gu|mu|sa)=/.test(search)
  if (urlHasConfig) {
    return { config: fromUrl.config, source: 'url', warnings: fromUrl.warnings }
  }

  if (storage) {
    const recent = loadRecent(storage)
    if (recent && isMeaningful(recent.config)) {
      return { config: recent.config, source: 'recent', warnings: recent.warnings }
    }
  }

  return { config: createDefaultConfig(), source: 'default', warnings: [] }
}

/** A stored config that is byte-identical to the defaults is not worth restoring. */
function isMeaningful(config: CollageConfig): boolean {
  return JSON.stringify(config) !== JSON.stringify(createDefaultConfig())
}

/** Browser storage with the interface the helpers above need. */
export function browserStorage(): StorageLike | null {
  try {
    if (typeof localStorage === 'undefined') return null
    const probe = '__collage_probe__'
    localStorage.setItem(probe, '1')
    localStorage.removeItem(probe)
    return localStorage
  } catch {
    return null
  }
}
