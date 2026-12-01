/**
 * Low-resolution live preview (F-01 / F-02).
 *
 * The preview is not a different renderer: it is the *same* compositor and the
 * same layout code, driven by a uniformly scaled configuration. That is what
 * guarantees "a preview never changes the final composition" — there is no
 * second code path that could drift.
 *
 * Scaling rules:
 * - output size and the pixel-valued style (gap, padding, radius, border) are
 *   multiplied by the same factor;
 * - the factor is capped at 1 (never upscale) and floored so the preview keeps
 *   at least 1 px everywhere;
 * - `presetId` is preserved: the UI should still show which preset is selected.
 */

import type { CollageConfig, StyleSpec } from '../types/config'

export interface PreviewScale {
  /** Multiplier applied to output size and pixel-based style values. */
  factor: number
  width: number
  height: number
}

/** Default long edge for the live preview; small enough to feel instant. */
export const DEFAULT_PREVIEW_EDGE = 480

export function previewScale(
  output: { width: number; height: number },
  maxEdge: number = DEFAULT_PREVIEW_EDGE,
): PreviewScale {
  const width = Math.max(1, Math.round(output.width))
  const height = Math.max(1, Math.round(output.height))
  // A non-positive cap is meaningless; treat it as "no downscale" rather than
  // collapsing the preview to a single pixel.
  const cap = maxEdge > 0 ? Math.floor(maxEdge) : Math.max(width, height)
  const longest = Math.max(width, height)

  if (longest <= cap) return { factor: 1, width, height }

  const factor = cap / longest
  return {
    factor,
    width: Math.max(1, Math.round(width * factor)),
    height: Math.max(1, Math.round(height * factor)),
  }
}

/**
 * Scales pixel values, keeping them non-negative integers.
 * Percentage spacing is unitless, so it is left untouched — that is exactly what
 * makes `50%` mean the same thing at preview and export size.
 */
export function scaleStyle(style: StyleSpec, factor: number): StyleSpec {
  const scale = (value: number, unit: 'px' | '%' | undefined) =>
    unit === '%' ? Math.max(0, Math.round(value)) : Math.max(0, Math.round(value * factor))
  return {
    ...style,
    gap: scale(style.gap, style.gapUnit),
    padding: scale(style.padding, style.paddingUnit),
    radius: Math.max(0, Math.round(style.radius * factor)),
    borderWidth: Math.max(0, Math.round(style.borderWidth * factor)),
  }
}

/** Config used for the preview canvas: identical composition, fewer pixels. */
export function previewConfig(config: CollageConfig, maxEdge: number = DEFAULT_PREVIEW_EDGE): CollageConfig {
  const scale = previewScale(config.output, maxEdge)
  if (scale.factor === 1) return { ...config, output: { ...config.output } }

  return {
    ...config,
    output: {
      width: scale.width,
      height: scale.height,
      presetId: config.output.presetId,
    },
    style: scaleStyle(config.style, scale.factor),
    safeArea: {
      top: Math.round(config.safeArea.top * scale.factor),
      right: Math.round(config.safeArea.right * scale.factor),
      bottom: Math.round(config.safeArea.bottom * scale.factor),
      left: Math.round(config.safeArea.left * scale.factor),
    },
  }
}

/** True when a config change should trigger a new preview render. */
export function affectsPreview(previous: CollageConfig, next: CollageConfig): boolean {
  return (
    previous.layoutId !== next.layoutId ||
    previous.fit !== next.fit ||
    previous.seed !== next.seed ||
    previous.background !== next.background ||
    previous.style !== next.style ||
    previous.output.width !== next.output.width ||
    previous.output.height !== next.output.height
  )
}
