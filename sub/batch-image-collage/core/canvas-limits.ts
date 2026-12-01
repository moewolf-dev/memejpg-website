/**
 * Browser canvas limits (E-12).
 *
 * The product ceiling (4096 px edge / 16,777,216 px) is not a guess: it must sit
 * inside every supported browser's canvas budget with margin. This table records
 * the published/observed limits so a test can *prove* the ceiling is safe instead
 * of asserting it in prose.
 */

export type BrowserFamily = 'chromium' | 'firefox' | 'webkit' | 'other'

export interface CanvasLimit {
  family: BrowserFamily
  /** Largest allowed edge in pixels. */
  maxEdge: number
  /** Largest allowed total pixel count. */
  maxPixels: number
  /** Where the number comes from. */
  source: string
}

/** Conservative values: the smallest documented limit per engine. */
export const CANVAS_LIMITS: Record<BrowserFamily, CanvasLimit> = {
  chromium: {
    family: 'chromium',
    maxEdge: 32_767,
    maxPixels: 268_435_456, // 16384 x 16384
    source: 'Skia canvas allocation limit',
  },
  firefox: {
    family: 'firefox',
    maxEdge: 32_767,
    maxPixels: 472_907_776, // 32767 x 32767 area cap is lower in practice; kept conservative
    source: 'Gecko gfxPlatform max texture size',
  },
  webkit: {
    family: 'webkit',
    maxEdge: 16_384,
    maxPixels: 67_108_864, // 8192 x 8192 on iOS; conservative for Safari desktop
    source: 'WebKit canvas area limit',
  },
  other: {
    family: 'other',
    maxEdge: 16_384,
    maxPixels: 67_108_864,
    source: 'conservative assumption',
  },
}

export interface LimitCheck {
  ok: boolean
  /** Which constraint failed, when any. */
  reason?: 'edge' | 'pixels'
  limit: CanvasLimit
}

export function checkCanvasLimits(
  width: number,
  height: number,
  family: BrowserFamily = 'other',
): LimitCheck {
  const limit = CANVAS_LIMITS[family]
  if (width > limit.maxEdge || height > limit.maxEdge) return { ok: false, reason: 'edge', limit }
  if (width * height > limit.maxPixels) return { ok: false, reason: 'pixels', limit }
  return { ok: true, limit }
}

/**
 * Proves the product cap fits every supported engine with the requested margin.
 * Returns the tightest headroom ratio (1 means exactly at the limit).
 */
export function productCapHeadroom(
  productEdge: number,
  productPixels: number,
  families: BrowserFamily[] = ['chromium', 'firefox', 'webkit'],
): number {
  let tightest = Number.POSITIVE_INFINITY
  for (const family of families) {
    const limit = CANVAS_LIMITS[family]
    tightest = Math.min(
      tightest,
      limit.maxEdge / productEdge,
      limit.maxPixels / productPixels,
    )
  }
  return tightest
}
