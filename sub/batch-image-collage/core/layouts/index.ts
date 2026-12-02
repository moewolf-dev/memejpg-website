/**
 * Layout registry (L-02).
 *
 * The renderer only ever talks to `getLayout()`: it must not switch on layout
 * names. Adding a layout means adding one entry here (plus metadata and tests),
 * never editing the renderer.
 */

import { CURVE_LAYOUTS } from './curve'
import { EXTENDED_LAYOUTS } from './extended'
import { GRID_LAYOUTS } from './grid'
import { RADIAL_LAYOUTS } from './radial'
import { EXTENDED_SHAPE_LAYOUTS, P0_SHAPE_LAYOUTS } from './shapes'
import type { LayoutContext, LayoutDefinition, Slot } from '../../types/layout'

/** The fifteen layouts shipped in P0 (D-14). */
export const P0_LAYOUTS: LayoutDefinition[] = [
  ...GRID_LAYOUTS,
  ...RADIAL_LAYOUTS,
  ...CURVE_LAYOUTS,
  ...P0_SHAPE_LAYOUTS,
]

/** Every registered layout: P0 plus the P1 extension set (11–22). */
export const ALL_LAYOUTS: LayoutDefinition[] = [...P0_LAYOUTS, ...EXTENDED_LAYOUTS, ...EXTENDED_SHAPE_LAYOUTS]

const REGISTRY = new Map<string, LayoutDefinition>(ALL_LAYOUTS.map((layout) => [layout.id, layout]))

export function getLayout(id: string): LayoutDefinition | undefined {
  return REGISTRY.get(id)
}

export function listLayouts(): LayoutDefinition[] {
  return [...REGISTRY.values()]
}

export function hasLayout(id: string): boolean {
  return REGISTRY.has(id)
}

/**
 * Runs a layout and normalises the result. Callers get a stable contract:
 * the returned slots are finite and inside the canvas.
 */
export function computeLayout(layoutId: string, context: LayoutContext): Slot[] {
  const layout = REGISTRY.get(layoutId)
  if (!layout) throw new Error(`unknown layout: ${layoutId}`)
  return layout.compute(context)
}
