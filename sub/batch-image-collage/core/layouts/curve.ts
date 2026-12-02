/**
 * Curve and scatter layouts (P0: 09 spiral, 10 random scatter).
 */

import { booleanParam, clampSlot, contentBox, numberParam, type LayoutDefinition, type Slot } from '../../types/layout'

export const archimedeanSpiral: LayoutDefinition = {
  id: 'spiral',
  nameKey: 'collage.layouts.spiral',
  category: 'curve',
  minCount: 3,
  maxCount: 30,
  recommendedCount: 12,
    aspectSensitivity: 'high',
    seedSensitive: true,
  compute: (context) => {
    const box = contentBox(context)
    const cx = box.x + box.width / 2
    const cy = box.y + box.height / 2
    const turns = numberParam(context.params, 'turns', { min: 1, max: 6, fallback: 2.5 })
    const follow = booleanParam(context.params, 'followPath', true)
    const maxRadius = Math.min(box.width, box.height) / 2
    const count = Math.max(1, context.count)
    const baseSize = Math.min(box.width, box.height) * 0.26

    const slots: Slot[] = []
    for (let index = 0; index < count; index += 1) {
      const t = count === 1 ? 0 : index / (count - 1)
      const angle = t * Math.PI * 2 * turns - Math.PI / 2
      const radius = maxRadius * (0.12 + 0.84 * t)
      const size = Math.max(8, baseSize * (1 - 0.45 * t))
      slots.push(
        clampSlot(
          {
            x: cx + Math.cos(angle) * radius - size / 2,
            y: cy + Math.sin(angle) * radius - size / 2,
            width: size,
            height: size,
            // Tangent to the spiral keeps the classic "following the curve" look.
            rotation: follow ? (angle * 180) / Math.PI + 90 : 0,
            depth: index,
          },
          context.width,
          context.height,
        ),
      )
    }
    return slots
  },
}

/**
 * Seeded scatter with rejection sampling: two slots must not sit on top of each
 * other (L-13's "never fully overlap" requirement), and every slot keeps a
 * minimum readable size.
 */
export const randomScatter: LayoutDefinition = {
  id: 'random-scatter',
  nameKey: 'collage.layouts.randomScatter',
  category: 'random',
  minCount: 1,
  maxCount: 30,
  recommendedCount: 10,
    aspectSensitivity: 'high',
    seedSensitive: true,
  compute: (context) => {
    const box = contentBox(context)
    const count = Math.max(1, context.count)
    const rotationRange = numberParam(context.params, 'rotation', { min: 0, max: 45, fallback: 12 })
    const sizeScale = numberParam(context.params, 'size', { min: 0.4, max: 1.6, fallback: 1 })

    const shorter = Math.min(box.width, box.height)
    const baseSize = Math.max(8, (shorter / (Math.sqrt(count) + 0.5)) * 0.92 * sizeScale)
    const minDistance = baseSize * 0.55

    const placed: Array<{ x: number; y: number }> = []
    const slots: Slot[] = []

    for (let index = 0; index < count; index += 1) {
      const size = Math.max(8, baseSize * (0.85 + context.random.next() * 0.3))
      const maxX = Math.max(box.x, box.x + box.width - size)
      const maxY = Math.max(box.y, box.y + box.height - size)

      let position = { x: box.x, y: box.y }
      for (let attempt = 0; attempt < 64; attempt += 1) {
        const candidate = {
          x: box.x + context.random.next() * (maxX - box.x),
          y: box.y + context.random.next() * (maxY - box.y),
        }
        const tooClose = placed.some((other) => {
          const dx = other.x - candidate.x
          const dy = other.y - candidate.y
          return Math.hypot(dx, dy) < minDistance
        })
        position = candidate
        if (!tooClose) break
      }
      placed.push(position)

      slots.push(
        clampSlot(
          {
            x: position.x,
            y: position.y,
            width: size,
            height: size,
            rotation:
              rotationRange === 0 ? 0 : (context.random.next() * 2 - 1) * rotationRange,
            depth: index,
          },
          context.width,
          context.height,
        ),
      )
    }
    return slots
  },
}

export const CURVE_LAYOUTS: LayoutDefinition[] = [archimedeanSpiral, randomScatter]
