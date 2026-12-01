/**
 * Layout engine contracts (D1 / L-01..L-03a).
 *
 * A layout is a pure function: given the canvas, the number of images and a
 * seeded random source, it returns slots in canvas coordinates. Layouts must not
 * touch the DOM, the clock or `Math.random()`, which is what makes "same seed =>
 * same result" testable.
 */

import type { LayoutParamValue } from '../types/config'
import type { RandomSource } from '../core/random'

export interface Slot {
  x: number
  y: number
  width: number
  height: number
  /** Degrees, clockwise. 0 keeps the image upright. */
  rotation: number
  /** Painting order; higher draws on top. */
  depth: number
}

export type LayoutCategory = 'grid' | 'radial' | 'curve' | 'random' | 'tree' | 'free' | 'shape'

export interface LayoutContext {
  /** Output canvas size in pixels. */
  width: number
  height: number
  /** Number of images the caller wants to place. */
  count: number
  /** Layout specific parameters, already validated by the caller. */
  params: Record<string, LayoutParamValue>
  random: RandomSource
  /** Gap between neighbouring slots, in pixels. */
  gap: number
  /** Safe-area padding around the canvas, in pixels. */
  padding: number
}

export interface LayoutDefinition {
  id: string
  /** i18n key suffix, resolved under `collage.layouts.<id>`. */
  nameKey: string
  category: LayoutCategory
  /** Slots this layout can place. */
  minCount: number
  maxCount: number
  recommendedCount: number
  /** True for layouts that derive positions from an SVG path (D2-shape). */
  usesSvgPath?: boolean
  compute: (context: LayoutContext) => Slot[]
}

export interface ContentBox {
  x: number
  y: number
  width: number
  height: number
}

export interface NumberParamRules {
  min: number
  max: number
  fallback: number
}

/** Reads a numeric layout parameter with a safe fallback. */
export function numberParam(
  params: Record<string, LayoutParamValue>,
  key: string,
  rules: NumberParamRules,
): number {
  const raw = params[key]
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return rules.fallback
  return Math.min(rules.max, Math.max(rules.min, raw))
}

export function booleanParam(
  params: Record<string, LayoutParamValue>,
  key: string,
  fallback: boolean,
): boolean {
  const raw = params[key]
  return typeof raw === 'boolean' ? raw : fallback
}

/** Safe area inside the canvas; never returns a negative size. */
export function contentBox(context: LayoutContext): ContentBox {
  const padding = Math.max(0, Math.min(context.padding, Math.floor(Math.min(context.width, context.height) / 2) - 1))
  return {
    x: padding,
    y: padding,
    width: Math.max(1, context.width - padding * 2),
    height: Math.max(1, context.height - padding * 2),
  }
}

/** Keeps a slot inside the canvas and guarantees a positive size. */
export function clampSlot(slot: Slot, width: number, height: number): Slot {
  const slotWidth = Math.max(1, Math.min(slot.width, width))
  const slotHeight = Math.max(1, Math.min(slot.height, height))
  return {
    ...slot,
    width: slotWidth,
    height: slotHeight,
    x: Math.max(0, Math.min(slot.x, width - slotWidth)),
    y: Math.max(0, Math.min(slot.y, height - slotHeight)),
  }
}
