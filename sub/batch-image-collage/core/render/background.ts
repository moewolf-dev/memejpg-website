/**
 * Background painting (E-02).
 *
 * `blur-sample` and `image` backgrounds need a bitmap supplied by the caller
 * (the first collage image, or a user-picked file). The function never fetches
 * anything: remote URLs are not part of the P0 design.
 */

import type { BackgroundSpec } from '../../types/config'
import { linearGradientLine, planDraw, type Size } from './geometry'

/** The subset of CanvasRenderingContext2D that background painting needs. */
export interface BackgroundContext {
  fillStyle: unknown
  globalAlpha: number
  filter: string
  clearRect(x: number, y: number, width: number, height: number): void
  fillRect(x: number, y: number, width: number, height: number): void
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): { addColorStop(offset: number, color: string): void }
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): {
    addColorStop(offset: number, color: string): void
  }
  save(): void
  restore(): void
  /** Variadic so the 5-arg and 9-arg canvas overloads both satisfy the type. */
  drawImage(image: unknown, ...args: number[]): void
}

export interface BackgroundOptions {
  /** Bitmap used by `blur-sample` and `image` backgrounds. */
  sample?: { image: unknown; width: number; height: number }
  /** Blur radius in pixels for `blur-sample`; defaults to a size-proportional value. */
  blurRadius?: number
}

export function paintBackground(
  context: BackgroundContext,
  size: Size,
  background: BackgroundSpec,
  options: BackgroundOptions = {},
): void {
  switch (background.kind) {
    case 'transparent': {
      context.clearRect(0, 0, size.width, size.height)
      return
    }

    case 'solid': {
      context.fillStyle = background.color
      context.fillRect(0, 0, size.width, size.height)
      return
    }

    case 'linear-gradient': {
      const line = linearGradientLine(background.angle, size)
      const gradient = context.createLinearGradient(line.x0, line.y0, line.x1, line.y1)
      gradient.addColorStop(0, background.from)
      gradient.addColorStop(1, background.to)
      context.fillStyle = gradient
      context.fillRect(0, 0, size.width, size.height)
      return
    }

    case 'radial-gradient': {
      const radius = Math.max(size.width, size.height) / 2
      const gradient = context.createRadialGradient(
        size.width / 2,
        size.height / 2,
        0,
        size.width / 2,
        size.height / 2,
        radius,
      )
      gradient.addColorStop(0, background.inner)
      gradient.addColorStop(1, background.outer)
      context.fillStyle = gradient
      context.fillRect(0, 0, size.width, size.height)
      return
    }

    case 'blur-sample': {
      if (!options.sample) {
        // No bitmap yet (first paint): fall back to a neutral fill so the canvas
        // is never left transparent by accident.
        context.fillStyle = '#ffffff'
        context.fillRect(0, 0, size.width, size.height)
        return
      }
      const radius =
        options.blurRadius ??
        Math.max(4, (Math.min(size.width, size.height) / 100) * Math.max(0, background.amount))
      const plan = planDraw(
        { width: options.sample.width, height: options.sample.height },
        { x: 0, y: 0, width: size.width, height: size.height },
        'cover',
      )
      context.save()
      context.filter = `blur(${Math.round(radius)}px)`
      // Draw slightly oversized so the blur does not reveal a soft edge.
      const bleed = Math.round(radius)
      context.drawImage(
        options.sample.image,
        plan.dx - bleed,
        plan.dy - bleed,
        plan.dw + bleed * 2,
        plan.dh + bleed * 2,
      )
      context.restore()
      context.filter = 'none'
      return
    }

    case 'image': {
      if (!options.sample) {
        context.fillStyle = '#ffffff'
        context.fillRect(0, 0, size.width, size.height)
        return
      }
      const plan = planDraw(
        { width: options.sample.width, height: options.sample.height },
        { x: 0, y: 0, width: size.width, height: size.height },
        'cover',
      )
      context.save()
      context.globalAlpha = Math.max(0, Math.min(1, background.opacity))
      context.drawImage(options.sample.image, plan.dx, plan.dy, plan.dw, plan.dh)
      context.restore()
      return
    }

    default: {
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, size.width, size.height)
    }
  }
}
