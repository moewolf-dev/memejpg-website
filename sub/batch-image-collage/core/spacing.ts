/**
 * Spacing resolution (E-01 / E-03).
 *
 * The configuration stores gap/padding with a unit; layouts and the compositor
 * always receive **pixels**. Resolving in one place means:
 * - percentage spacing scales with the canvas, so a preview and an export have
 *   identical proportions;
 * - every consumer (executor, preview, tests) uses the same numbers.
 */

import type { SafeArea, SpacingUnit, StyleSpec } from '../types/config'
import { DEFAULT_SAFE_AREA } from '../types/config'

export interface Size {
  width: number
  height: number
}

export interface ResolvedSpacing {
  gap: number
  padding: number
  safeArea: SafeArea
}

/**
 * Percentage spacing is relative to the shorter side, which keeps gaps visually
 * even on portrait and landscape canvases alike.
 */
export function resolveLength(value: number, unit: SpacingUnit, size: Size): number {
  if (!Number.isFinite(value) || value <= 0) return 0
  if (unit === 'px') return Math.round(value)
  const basis = Math.min(Math.max(1, size.width), Math.max(1, size.height))
  return Math.round((basis * Math.min(value, 100)) / 100)
}

export function normalizeSafeArea(safeArea?: Partial<SafeArea> | null): SafeArea {
  return {
    top: Math.max(0, Math.round(Number(safeArea?.top ?? 0) || 0)),
    right: Math.max(0, Math.round(Number(safeArea?.right ?? 0) || 0)),
    bottom: Math.max(0, Math.round(Number(safeArea?.bottom ?? 0) || 0)),
    left: Math.max(0, Math.round(Number(safeArea?.left ?? 0) || 0)),
  }
}

export function resolveSpacing(
  style: StyleSpec,
  size: Size,
  safeArea: SafeArea = DEFAULT_SAFE_AREA,
): ResolvedSpacing {
  return {
    gap: resolveLength(style.gap, style.gapUnit, size),
    padding: resolveLength(style.padding, style.paddingUnit, size),
    safeArea: normalizeSafeArea(safeArea),
  }
}

/** Usable area after padding and safe-area insets; never negative. */
export function innerBox(
  size: Size,
  spacing: ResolvedSpacing,
): { x: number; y: number; width: number; height: number } {
  const left = spacing.padding + spacing.safeArea.left
  const right = spacing.padding + spacing.safeArea.right
  const top = spacing.padding + spacing.safeArea.top
  const bottom = spacing.padding + spacing.safeArea.bottom
  return {
    x: left,
    y: top,
    width: Math.max(1, size.width - left - right),
    height: Math.max(1, size.height - top - bottom),
  }
}
