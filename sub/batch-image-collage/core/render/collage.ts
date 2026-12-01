/**
 * Collage compositor (E-01 / E-03 / F-02).
 *
 * One function paints a whole collage. The preview and the export call it with
 * different canvas sizes but identical arguments, which is what guarantees
 * "the preview does not change the final composition".
 *
 * The context is a structural interface rather than `CanvasRenderingContext2D`
 * so the same code can run against OffscreenCanvas, a plain canvas, or a
 * recording stub in tests.
 */

import type { CollageConfig, FitMode } from '../../types/config'
import type { Slot } from '../../types/layout'
import type { BackgroundContext, BackgroundOptions } from './background'
import { paintBackground } from './background'
import { planDraw, safeRadius, type Rect, type Size } from './geometry'

/** Additional 2D methods the compositor needs on top of the background ones. */
export interface CollageContext extends BackgroundContext {
  strokeStyle: unknown
  lineWidth: number
  shadowColor: string
  shadowBlur: number
  shadowOffsetX: number
  shadowOffsetY: number
  imageSmoothingEnabled: boolean
  imageSmoothingQuality: 'low' | 'medium' | 'high'
  beginPath(): void
  moveTo(x: number, y: number): void
  lineTo(x: number, y: number): void
  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void
  closePath(): void
  fill(): void
  stroke(): void
  clip(): void
  rect(x: number, y: number, width: number, height: number): void
  translate(x: number, y: number): void
  rotate(angle: number): void
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void
}

/** A decoded, upright bitmap ready to be drawn. */
export interface RenderImage {
  bitmap: unknown
  width: number
  height: number
}

export interface PaintCollageOptions {
  width: number
  height: number
  slots: Slot[]
  images: RenderImage[]
  config: CollageConfig
  backgroundSample?: BackgroundOptions['sample']
}

export interface PaintStats {
  /** Number of slots actually painted (may be fewer than requested). */
  paintedSlots: number
  skippedSlots: number
}

/** Rounded rectangle path; radius is clamped so it never inverts the shape. */
function traceRoundRect(context: CollageContext, rect: Rect, radius: number): void {
  const r = safeRadius(radius, rect.width, rect.height)
  context.beginPath()
  if (r <= 0) {
    context.rect(rect.x, rect.y, rect.width, rect.height)
    context.closePath()
    return
  }
  const { x, y, width, height } = rect
  context.moveTo(x + r, y)
  context.lineTo(x + width - r, y)
  context.quadraticCurveTo(x + width, y, x + width, y + r)
  context.lineTo(x + width, y + height - r)
  context.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
  context.lineTo(x + r, y + height)
  context.quadraticCurveTo(x, y + height, x, y + height - r)
  context.lineTo(x, y + r)
  context.quadraticCurveTo(x, y, x + r, y)
  context.closePath()
}

function paintOneSlot(
  context: CollageContext,
  slot: Slot,
  image: RenderImage,
  config: CollageConfig,
  canvas: Size,
): void {
  const fit: FitMode = config.fit
  const radius = safeRadius(config.style.radius, slot.width, slot.height)
  const rotation = ((slot.rotation % 360) * Math.PI) / 180
  const centreX = slot.x + slot.width / 2
  const centreY = slot.y + slot.height / 2

  context.save()

  if (rotation !== 0) {
    context.translate(centreX, centreY)
    context.rotate(rotation)
    context.translate(-centreX, -centreY)
  }

  if (config.style.shadow) {
    const shorter = Math.min(canvas.width, canvas.height)
    context.shadowColor = 'rgba(0, 0, 0, 0.28)'
    context.shadowBlur = Math.max(2, shorter * 0.012)
    context.shadowOffsetX = 0
    context.shadowOffsetY = Math.max(1, shorter * 0.004)
  }

  if (radius > 0) {
    traceRoundRect(context, slot, radius)
    context.clip()
  }

  const plan = planDraw({ width: image.width, height: image.height }, slot, fit)

  if (config.style.borderWidth > 0) {
    // The border is painted as a filled rounded rect behind the image so the
    // radius stays consistent; the image is inset by the border width.
    context.fillStyle = config.style.borderColor
    traceRoundRect(context, slot, radius)
    context.fill()
    const inset = Math.min(config.style.borderWidth, Math.floor(Math.min(slot.width, slot.height) / 2) - 1)
    if (inset > 0) {
      const inner: Rect = {
        x: slot.x + inset,
        y: slot.y + inset,
        width: Math.max(1, slot.width - inset * 2),
        height: Math.max(1, slot.height - inset * 2),
      }
      context.save()
      traceRoundRect(context, inner, radius > inset ? radius - inset : 0)
      context.clip()
      context.drawImage(
        image.bitmap,
        plan.sx,
        plan.sy,
        plan.sw,
        plan.sh,
        inner.x,
        inner.y,
        inner.width,
        inner.height,
      )
      context.restore()
      context.restore()
      return
    }
  }

  context.drawImage(image.bitmap, plan.sx, plan.sy, plan.sw, plan.sh, plan.dx, plan.dy, plan.dw, plan.dh)
  context.restore()
}

/**
 * Paints background + every slot. Missing images are skipped rather than drawn
 * as empty boxes, and the returned stats let the caller report "3 of 9 slots
 * could not be filled" instead of pretending success.
 */
export function paintCollage(
  context: CollageContext,
  options: PaintCollageOptions,
): PaintStats {
  const size: Size = { width: options.width, height: options.height }
  const { config, slots, images } = options

  context.setTransform(1, 0, 0, 1, 0, 0)
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'

  paintBackground(context, size, config.background, { sample: options.backgroundSample })

  let painted = 0
  for (const [index, slot] of slots.entries()) {
    const image = images[index]
    if (!image) continue
    paintOneSlot(context, slot, image, config, size)
    painted += 1
  }

  return { paintedSlots: painted, skippedSlots: slots.length - painted }
}
