/**
 * Pure geometry for drawing an image into a slot (E-04).
 *
 * Keeping the crop maths separate from canvas calls means it can be tested
 * without a GPU, and the preview and the final render share exactly one
 * implementation (F-02).
 */

import type { FitMode } from '../../types/config'

export interface Size {
  width: number
  height: number
}

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface DrawPlan {
  /** Source rectangle inside the bitmap. */
  sx: number
  sy: number
  sw: number
  sh: number
  /** Destination rectangle inside the canvas. */
  dx: number
  dy: number
  dw: number
  dh: number
}

/**
 * `cover` crops the source to fill the slot; `contain` letterboxes it.
 * Both centre the result. Never returns a zero-sized draw.
 */
export function planDraw(source: Size, slot: Rect, fit: FitMode): DrawPlan {
  const sourceWidth = Math.max(1, source.width)
  const sourceHeight = Math.max(1, source.height)
  const slotWidth = Math.max(1, slot.width)
  const slotHeight = Math.max(1, slot.height)

  const scale =
    fit === 'cover'
      ? Math.max(slotWidth / sourceWidth, slotHeight / sourceHeight)
      : Math.min(slotWidth / sourceWidth, slotHeight / sourceHeight)

  if (fit === 'cover') {
    const sw = slotWidth / scale
    const sh = slotHeight / scale
    return {
      sx: (sourceWidth - sw) / 2,
      sy: (sourceHeight - sh) / 2,
      sw,
      sh,
      dx: slot.x,
      dy: slot.y,
      dw: slotWidth,
      dh: slotHeight,
    }
  }

  const dw = sourceWidth * scale
  const dh = sourceHeight * scale
  return {
    sx: 0,
    sy: 0,
    sw: sourceWidth,
    sh: sourceHeight,
    dx: slot.x + (slotWidth - dw) / 2,
    dy: slot.y + (slotHeight - dh) / 2,
    dw,
    dh,
  }
}

/** Rounds a slot's corner radius so it can never exceed half the shorter side. */
export function safeRadius(radius: number, width: number, height: number): number {
  const limit = Math.max(0, Math.min(width, height) / 2)
  return Math.max(0, Math.min(radius, limit))
}

/** Linear gradient endpoints for an angle in degrees (0 = bottom→top). */
export function linearGradientLine(
  angleDegrees: number,
  size: Size,
): { x0: number; y0: number; x1: number; y1: number } {
  const radians = (angleDegrees * Math.PI) / 180
  const cx = size.width / 2
  const cy = size.height / 2
  // 0 degrees points up and the angle grows clockwise, matching CSS
  // `linear-gradient(<angle>, ...)`.
  const sin = Math.sin(radians)
  const cos = Math.cos(radians)
  // Project the box onto the gradient direction so the ramp always spans the
  // full gradient line regardless of angle.
  const half = (Math.abs(sin) * size.width + Math.abs(cos) * size.height) / 2
  const dx = sin * half
  const dy = -cos * half
  return { x0: cx - dx, y0: cy - dy, x1: cx + dx, y1: cy + dy }
}
