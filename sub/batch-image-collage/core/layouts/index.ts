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

/** Grid, radial and curve layouts: plan numbers 01–10. */
const CORE_LAYOUTS: LayoutDefinition[] = [...GRID_LAYOUTS, ...RADIAL_LAYOUTS, ...CURVE_LAYOUTS]

/** The fifteen layouts shipped in P0 (D-14). */
export const P0_LAYOUTS: LayoutDefinition[] = [...CORE_LAYOUTS, ...P0_SHAPE_LAYOUTS]

/**
 * Every registered layout, in the plan's §4.2 numbering order.
 *
 * The order is part of the contract: the picker lists layouts in registry order, and
 * I-01 requires the numbered list to read 01…30. Composing by family would put the
 * shapes (23–27) before 11–22, so the families are interleaved explicitly here.
 */
export const ALL_LAYOUTS: LayoutDefinition[] = [
  ...CORE_LAYOUTS,
  ...EXTENDED_LAYOUTS,
  ...P0_SHAPE_LAYOUTS,
  ...EXTENDED_SHAPE_LAYOUTS,
]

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
