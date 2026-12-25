export const MAX_EDGE = 4096
export const MAX_PIXELS = 16_777_216
export const MAX_FILES = 200
export const MIN_DPI = 72
export const MAX_DPI = 1200
export const MIN_QUALITY = 0.5
export const MAX_QUALITY = 1

export function mmToPixels(mm: number, dpi: number): number {
  const value = Math.round((mm / 25.4) * dpi)
  return Math.max(1, Number.isFinite(value) ? value : 1)
}

export interface SizeCheck {
  ok: boolean
  reason?: 'edge' | 'pixels'
}

/** The same ceiling for every output, regardless of which tool produced it. */
export function checkOutputSize(width: number, height: number): SizeCheck {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) {
    return { ok: false, reason: 'edge' }
  }
  if (width > MAX_EDGE || height > MAX_EDGE) return { ok: false, reason: 'edge' }
  if (width * height > MAX_PIXELS) return { ok: false, reason: 'pixels' }
  return { ok: true }
}

/** Proportionally shrink an oversized output and report whether it changed. */
export function fitWithinLimits(width: number, height: number): { width: number; height: number; changed: boolean } {
  const roundedWidth = Math.round(Number.isFinite(width) ? width : 1)
  const roundedHeight = Math.round(Number.isFinite(height) ? height : 1)
  let w = Math.max(1, roundedWidth)
  let h = Math.max(1, roundedHeight)
  // Zero, negative, fractional-to-zero and non-finite sizes are clamped to 1 px.
  let changed =
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    roundedWidth < 1 ||
    roundedHeight < 1

  if (w > MAX_EDGE || h > MAX_EDGE) {
    const scale = Math.min(MAX_EDGE / w, MAX_EDGE / h)
    w = Math.max(1, Math.floor(w * scale))
    h = Math.max(1, Math.floor(h * scale))
    changed = true
  }
  if (w * h > MAX_PIXELS) {
    const scale = Math.sqrt(MAX_PIXELS / (w * h))
    w = Math.max(1, Math.floor(w * scale))
    h = Math.max(1, Math.floor(h * scale))
    changed = true
  }
  return { width: w, height: h, changed }
}
