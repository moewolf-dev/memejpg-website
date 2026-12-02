/**
 * Radial family layouts (P0: 07 center focus, 08 concentric rings).
 * Both keep a single focal point at the canvas centre and place the rest of the
 * images on one or more rings.
 */

import {
  clampSlot,
  contentBox,
  numberParam,
  type LayoutContext,
  type LayoutDefinition,
  type Slot,
} from '../../types/layout'

function centre(context: LayoutContext): { cx: number; cy: number; radius: number } {
  const box = contentBox(context)
  return {
    cx: box.x + box.width / 2,
    cy: box.y + box.height / 2,
    radius: Math.min(box.width, box.height) / 2,
  }
}

export const centerFocus: LayoutDefinition = {
  id: 'center-focus',
  nameKey: 'collage.layouts.centerFocus',
  category: 'radial',
  minCount: 1,
  maxCount: 30,
  recommendedCount: 7,
    aspectSensitivity: 'low',
    seedSensitive: false,
  compute: (context) => {
    const box = contentBox(context)
    const { cx, cy, radius } = centre(context)
    const ratio = numberParam(context.params, 'mainRatio', { min: 0.3, max: 0.9, fallback: 0.58 })
    const mainSize = Math.min(box.width, box.height) * ratio

    const slots: Slot[] = [
      clampSlot(
        {
          x: cx - mainSize / 2,
          y: cy - mainSize / 2,
          width: mainSize,
          height: mainSize,
          rotation: 0,
          depth: 0,
        },
        context.width,
        context.height,
      ),
    ]

    const others = Math.max(0, context.count - 1)
    if (others === 0) return slots

    const itemSize = Math.max(8, Math.min(box.width, box.height) * 0.22)
    const orbit = Math.max(itemSize / 2, radius - itemSize / 2 - context.gap)
    for (let index = 0; index < others; index += 1) {
      const angle = -Math.PI / 2 + (index * Math.PI * 2) / others
      slots.push(
        clampSlot(
          {
            x: cx + Math.cos(angle) * orbit - itemSize / 2,
            y: cy + Math.sin(angle) * orbit - itemSize / 2,
            width: itemSize,
            height: itemSize,
            rotation: 0,
            depth: index + 1,
          },
          context.width,
          context.height,
        ),
      )
    }
    return slots
  },
}

export const radialRings: LayoutDefinition = {
  id: 'radial-rings',
  nameKey: 'collage.layouts.radialRings',
  category: 'radial',
  minCount: 3,
  maxCount: 30,
  recommendedCount: 12,
    aspectSensitivity: 'medium',
    seedSensitive: false,
  compute: (context) => {
    const box = contentBox(context)
    const { cx, cy, radius } = centre(context)
    const requestedRings = numberParam(context.params, 'rings', { min: 1, max: 6, fallback: 0 })
    const rings =
      requestedRings > 0 ? requestedRings : Math.max(1, Math.min(4, Math.round(Math.sqrt(context.count / 2))))

    // Distribute images proportional to ring circumference so spacing looks even.
    const weights = Array.from({ length: rings }, (_, index) => index + 1)
    const totalWeight = weights.reduce((sum, value) => sum + value, 0)
    const perRing = weights.map((weight) => Math.max(1, Math.round((context.count * weight) / totalWeight)))

    const slots: Slot[] = []
    let placed = 0
    for (let ring = 0; ring < rings && placed < context.count; ring += 1) {
      const ringRadius = (radius * (ring + 1)) / (rings + 0.35)
      const itemSize = Math.max(8, Math.min(box.width, box.height) * (0.26 - ring * 0.05))
      const capacity = perRing[ring]
      for (let index = 0; index < capacity && placed < context.count; index += 1) {
        const angle = -Math.PI / 2 + (index * Math.PI * 2) / capacity + ring * 0.35
        slots.push(
          clampSlot(
            {
              x: cx + Math.cos(angle) * ringRadius - itemSize / 2,
              y: cy + Math.sin(angle) * ringRadius - itemSize / 2,
              width: itemSize,
              height: itemSize,
              rotation: 0,
              depth: placed,
            },
            context.width,
            context.height,
          ),
        )
        placed += 1
      }
    }
    return slots
  },
}

export const RADIAL_LAYOUTS: LayoutDefinition[] = [centerFocus, radialRings]
