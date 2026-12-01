/**
 * Browser capability detection (A-13 / F-15 / G-01 / G-11).
 *
 * Detection is expressed as a pure function over an environment object so the
 * decision table can be unit tested without a browser. The real environment is
 * assembled once at startup from `globalThis`.
 */

export type EncodableMime = 'image/png' | 'image/jpeg' | 'image/webp'

export interface CapabilityEnvironment {
  hasOffscreenCanvas?: boolean
  hasCreateImageBitmap?: boolean
  hasShowDirectoryPicker?: boolean
  hasShowSaveFilePicker?: boolean
  hasCanShare?: boolean
  /** Returns true when `navigator.canShare({ files })` accepts files. */
  canShareFiles?: boolean
  /**
   * Probes canvas encoding support. Implementations return the produced data
   * URL, because browsers silently fall back to PNG for unsupported MIME types.
   */
  toDataURL?: (mime: string) => string
}

export interface Capabilities {
  offscreenCanvas: boolean
  imageBitmap: boolean
  /** Directory picking + writing (Chromium only). */
  fileSystemAccess: boolean
  /** Save-file picker, when available. */
  saveFilePicker: boolean
  /** Web Share that accepts files (mobile-first). */
  webShareFiles: boolean
  encodable: Record<EncodableMime, boolean>
  /** Human readable summary for the diagnostics panel / automation capabilities. */
  summary: {
    tier: 'modern' | 'limited' | 'degraded'
    notes: string[]
  }
}

const ALL_MIMES: EncodableMime[] = ['image/png', 'image/jpeg', 'image/webp']

export function detectCapabilities(env: CapabilityEnvironment): Capabilities {
  const encodable = {
    'image/png': true, // every browser can encode PNG
    'image/jpeg': probeEncoding(env, 'image/jpeg'),
    'image/webp': probeEncoding(env, 'image/webp'),
  }

  const capabilities: Capabilities = {
    offscreenCanvas: env.hasOffscreenCanvas === true,
    imageBitmap: env.hasCreateImageBitmap === true,
    fileSystemAccess: env.hasShowDirectoryPicker === true,
    saveFilePicker: env.hasShowSaveFilePicker === true,
    webShareFiles: env.hasCanShare === true && env.canShareFiles === true,
    encodable,
    summary: { tier: 'modern', notes: [] },
  }

  const notes: string[] = []
  if (!capabilities.imageBitmap) notes.push('createImageBitmap missing: decode falls back to <img>')
  if (!capabilities.offscreenCanvas) notes.push('OffscreenCanvas missing: rendering stays on the main thread')
  if (!capabilities.fileSystemAccess) notes.push('no directory picker: exports use download or ZIP')
  if (!capabilities.webShareFiles) notes.push('file sharing unavailable')

  const tier: Capabilities['summary']['tier'] = !capabilities.imageBitmap
    ? 'degraded'
    : capabilities.fileSystemAccess && capabilities.offscreenCanvas
      ? 'modern'
      : 'limited'

  capabilities.summary = { tier, notes }
  return capabilities
}

function probeEncoding(env: CapabilityEnvironment, mime: EncodableMime): boolean {
  if (!env.toDataURL) return false
  try {
    return env.toDataURL(mime).startsWith(`data:${mime}`)
  } catch {
    return false
  }
}

/** True when the requested output MIME can actually be produced. */
export function isEncodable(capabilities: Capabilities, mime: string): mime is EncodableMime {
  return (ALL_MIMES as string[]).includes(mime) && capabilities.encodable[mime as EncodableMime] === true
}

/** Encodable formats in preference order, used to pick a fallback. */
export function encodableMimes(capabilities: Capabilities): EncodableMime[] {
  return ALL_MIMES.filter((mime) => capabilities.encodable[mime])
}

/**
 * Picks an export format: the requested one when possible, otherwise the best
 * available fallback. Never returns a MIME the browser cannot encode.
 */
export function resolveOutputMime(capabilities: Capabilities, requested: string): {
  mime: EncodableMime
  fallback: boolean
} {
  if (isEncodable(capabilities, requested)) return { mime: requested, fallback: false }
  const available = encodableMimes(capabilities)
  // PNG is the safest fallback: lossless and supports transparency.
  const mime = available.includes('image/png') ? 'image/png' : (available[0] ?? 'image/png')
  return { mime, fallback: mime !== requested }
}

/** Reads the real environment. Kept separate so tests never touch globals. */
export function detectBrowserEnvironment(): CapabilityEnvironment {
  if (typeof globalThis === 'undefined') return {}

  const scope = globalThis as {
    OffscreenCanvas?: unknown
    createImageBitmap?: unknown
    navigator?: {
      canShare?: (data: { files?: unknown[] }) => boolean
      share?: unknown
    }
    document?: { createElement?: (tag: string) => unknown }
  }

  const env: CapabilityEnvironment = {
    hasOffscreenCanvas: typeof scope.OffscreenCanvas === 'function',
    hasCreateImageBitmap: typeof scope.createImageBitmap === 'function',
    hasShowDirectoryPicker:
      typeof (scope as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function',
    hasShowSaveFilePicker:
      typeof (scope as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker === 'function',
    hasCanShare: typeof scope.navigator?.canShare === 'function',
  }

  if (scope.navigator?.canShare) {
    try {
      // A tiny PNG is enough to test the file-sharing capability.
      const probe = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'p.png', { type: 'image/png' })
      env.canShareFiles = scope.navigator.canShare({ files: [probe] })
    } catch {
      env.canShareFiles = false
    }
  }

  try {
    const canvas = scope.document?.createElement?.('canvas') as
      | { getContext?: (id: string) => unknown; toDataURL?: (mime: string) => string }
      | undefined
    const context = canvas?.getContext?.('2d')
    if (canvas?.toDataURL && context) env.toDataURL = (mime) => canvas.toDataURL!(mime)
  } catch {
    // Canvas probing is best-effort; absence simply reports "not encodable".
  }

  return env
}
