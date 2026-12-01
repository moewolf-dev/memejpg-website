/**
 * Encoding decisions (E-11).
 *
 * JPEG has no alpha channel. Encoding a transparent collage straight to JPEG
 * silently turns transparency black in some browsers and white in others, which
 * makes the same input look different per browser — exactly the L2 promise we
 * refuse to break. The fix is to composite onto an explicit opaque colour first.
 */

import type { BackgroundSpec } from '../types/config'

/** Formats that cannot carry an alpha channel. */
export const OPAQUE_ONLY_MIME = new Set(['image/jpeg', 'image/jpg'])

/** The colour used when a transparent canvas must be flattened. */
export const JPEG_FLATTEN_COLOR = '#ffffff'

export function isOpaqueOnly(mime: string): boolean {
  return OPAQUE_ONLY_MIME.has(mime.toLowerCase())
}

export function isTransparentBackground(background: BackgroundSpec | undefined): boolean {
  return background?.kind === 'transparent'
}

/**
 * True when the render must be flattened before encoding:
 * an opaque-only format combined with a transparent background.
 */
export function needsFlatten(mime: string, background: BackgroundSpec | undefined): boolean {
  return isOpaqueOnly(mime) && isTransparentBackground(background)
}

/** Colour to flatten onto; a solid background keeps its own colour. */
export function flattenColor(background: BackgroundSpec | undefined): string {
  if (background?.kind === 'solid') return background.color
  return JPEG_FLATTEN_COLOR
}
