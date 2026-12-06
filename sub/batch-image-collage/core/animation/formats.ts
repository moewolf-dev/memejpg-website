/**
 * Animated export support matrix (H-06).
 *
 * The rule is that a user learns before generating that a format cannot be produced,
 * never after waiting through an encode. This module answers that question from
 * capability data, and names the static fallback so the UI can offer it in the same
 * breath.
 */

export type AnimatedMime = 'image/gif' | 'image/apng' | 'image/webp'

export interface AnimatedSupport {
  mime: AnimatedMime
  supported: boolean
  /** Why it is unsupported, and what the user should pick instead. */
  reason?: 'no-native-encoder' | 'not-implemented' | 'encoder-unavailable' | 'canvas-unreadable'
  fallback?: 'image/png' | 'image/webp' | 'image/gif'
}

export interface AnimatedEnvironment {
  /** `getImageData` works, which frame capture needs. */
  readableCanvas: boolean
  /** OffscreenCanvas or DOM canvas can encode stills. */
  encodesStills: boolean
  /** Whether our own GIF encoder is loaded; it always is when bundled. */
  gifEncoder: boolean
}

/**
 * Static capability description. APNG is not implemented yet (it needs a PNG chunk
 * assembler) and animated WebP has no browser encoder, so both report themselves
 * with a concrete fallback.
 */
export function animatedSupport(environment: AnimatedEnvironment): AnimatedSupport[] {
  const gif: AnimatedSupport = environment.readableCanvas
    ? { mime: 'image/gif', supported: environment.gifEncoder }
    : { mime: 'image/gif', supported: false, reason: 'canvas-unreadable', fallback: 'image/png' }

  return [
    gif,
    {
      // APNG reuses the browser's PNG encoder plus our own chunk assembler, so it is
      // available wherever stills can be encoded.
      mime: 'image/apng',
      supported: environment.encodesStills && environment.readableCanvas,
      ...(environment.encodesStills && environment.readableCanvas
        ? {}
        : { reason: 'canvas-unreadable' as const, fallback: 'image/gif' as const }),
    },
    {
      mime: 'image/webp',
      supported: false,
      reason: 'no-native-encoder',
      fallback: 'image/gif',
    },
  ]
}

/** Pre-export check for one requested format. */
export function checkAnimatedExport(
  requested: AnimatedMime,
  environment: AnimatedEnvironment,
): { ok: true } | { ok: false; reason: string; fallback: string } {
  const entry = animatedSupport(environment).find((candidate) => candidate.mime === requested)
  if (!entry) return { ok: false, reason: 'unknown-format', fallback: 'image/png' }
  if (entry.supported) return { ok: true }
  return { ok: false, reason: entry.reason ?? 'unsupported', fallback: entry.fallback ?? 'image/png' }
}
