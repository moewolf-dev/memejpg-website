/**
 * Layouts 11–22 (L-14).
 *
 * Each entry follows the same contract as the P0 set: one `compute()` that places
 * minutes per slot, never reads globals, and is deterministic for a given seed
 * unless `seedSensitive` says otherwise.
 *
 * The implementations favour "recognisable silhouette over clever maths": a
 * honeycomb must look like a honeycomb, a wave must read as a wave at thumbnail
 * size, and an empty or degenerate box must still return valid slots.
 */

import {
  clampSlot,
  contentBox,
  numberParam,
  type LayoutContext,
  type LayoutDefinition,
  type Slot,
} from '../../types/layout'

function sizeFor(context: LayoutContext, ratio: number): number {
  const box = contentBox(context)
  return Math.max(8, Math.min(box.width, box.height) * ratio)
}

function place(
  context: LayoutContext,
  centreX: number,
  centreY: number,
  size: number,
  index: number,
  rotation = 0,
): Slot {
  return clampSlot(
    {
      x: centreX - size / 2,
      y: centreY - size / 2,
      width: size,
      height: size,
      rotation,
      depth: index,
    },
    context.width,
    context.height,
  )
}

/* ------------------------------------------------------------------ 11 hex */

export const hexHoneycomb: LayoutDefinition = {
  id: 'hex-honeycomb',
  nameKey: 'collage.layouts.hexHoneycomb',
  category: 'grid',
  minCount: 3,
  maxCount: 30,
  recommendedCount: 12,
  aspectSensitivity: 'medium',
  seedSensitive: false,
  compute: (context) => {
    const box = contentBox(context)
    const count = Math.max(1, context.count)
    // Choose column count so cells stay roughly square; rows follow.
    const columns = Math.max(1, Math.ceil(Math.sqrt(count)))
    const rows = Math.ceil(count / columns)
    const cellWidth = box.width / (columns + 0.5)
    const cellHeight = box.height / (rows + 0.25)
    const size = Math.max(8, Math.min(cellWidth, cellHeight) * 0.92 - context.gap / 2)

    const slots: Slot[] = []
    for (let index = 0; index < count; index += 1) {
      const column = index % columns
      const row = Math.floor(index / columns)
      const stagger = row % 2 === 0 ? 0 : cellWidth / 2
      const centreX = box.x + cellWidth / 2 + column * cellWidth + stagger
      const centreY = box.y + cellHeight / 2 + row * cellHeight
      slots.push(place(context, centreX, centreY, size, index))
    }
    return slots
  },
}

/* ---------------------------------------------------------------- 12 zigzag */

export const zigzagPath: LayoutDefinition = {
  id: 'zigzag-path',
  nameKey: 'collage.layouts.zigzagPath',
  category: 'curve',
  minCount: 3,
  maxCount: 30,
  recommendedCount: 10,
  aspectSensitivity: 'high',
  seedSensitive: false,
  compute: (context) => {
    const box = contentBox(context)
    const count = Math.max(1, context.count)
    const size = sizeFor(context, 0.18)
    const amplitude = Math.max(0, (box.height - size) / 2)
    const step = count <= 1 ? 0 : box.width / (count - 1)

    return Array.from({ length: count }, (_, index) => {
      const x = box.x + step * index
      const direction = index % 2 === 0 ? -1 : 1
      const y = box.y + size / 2 + amplitude + direction * amplitude
      return place(context, x, y, size, index)
    })
  },
}

/* --------------------------------------------------------------- 13 stairs */

export const diagonalStairs: LayoutDefinition = {
  id: 'diagonal-stairs',
  nameKey: 'collage.layouts.diagonalStairs',
  category: 'curve',
  minCount: 3,
  maxCount: 30,
  recommendedCount: 9,
  aspectSensitivity: 'medium',
  seedSensitive: false,
  compute: (context) => {
    const box = contentBox(context)
    const count = Math.max(1, context.count)
    const size = sizeFor(context, 0.16)
    const span = Math.min(box.width, box.height) - size
    const stepX = count <= 1 ? 0 : (box.width - size) / (count - 1)
    const stepY = count <= 1 ? 0 : span / (count - 1)

    return Array.from({ length: count }, (_, index) =>
      place(context, box.x + size / 2 + stepX * index, box.y + size / 2 + stepY * index, size, index),
    )
  },
}

/* --------------------------------------------------------------- 14 mirror */

export const mirrorSymmetry: LayoutDefinition = {
  id: 'mirror-symmetry',
  nameKey: 'collage.layouts.mirrorSymmetry',
  category: 'grid',
  minCount: 2,
  maxCount: 30,
  recommendedCount: 8,
  aspectSensitivity: 'low',
  seedSensitive: false,
  compute: (context) => {
    const box = contentBox(context)
    const count = Math.max(1, context.count)
    const centreX = box.x + box.width / 2
    const columns = Math.max(1, Math.ceil(count / 3))
    const rows = Math.max(1, Math.ceil(count / columns))
    const cellWidth = box.width / (columns * 2 + 0.6)
    const cellHeight = box.height / (rows + 0.4)
    const size = Math.max(8, Math.min(cellWidth, cellHeight) * 0.9 - context.gap / 2)
    const offset = Math.max(size * 0.6, cellWidth * 0.55)

    const slots: Slot[] = []
    for (let index = 0; index < count; index += 1) {
      const column = Math.floor(index / rows)
      const row = index % rows
      // Alternate sides, moving outward so the axis stays visually centred.
      const side = index % 2 === 0 ? -1 : 1
      const distance = offset + column * cellWidth
      const centreY = box.y + cellHeight / 2 + row * cellHeight
      slots.push(place(context, centreX + side * distance, centreY, size, index))
    }
    return slots
  },
}

/* ----------------------------------------------------------------- 15 horn */

export const hornCurve: LayoutDefinition = {
  id: 'horn-curve',
  nameKey: 'collage.layouts.hornCurve',
  category: 'curve',
  minCount: 3,
  maxCount: 30,
  recommendedCount: 9,
  aspectSensitivity: 'high',
  seedSensitive: false,
  compute: (context) => {
    const box = contentBox(context)
    const count = Math.max(1, context.count)
    const size = sizeFor(context, 0.15)
    const centreY = box.y + box.height / 2
    const halfHeight = Math.max(0, (box.height - size) / 2)

    return Array.from({ length: count }, (_, index) => {
      const t = count <= 1 ? 0.5 : index / (count - 1)
      const x = box.x + size / 2 + (box.width - size) * t
      // Funnel: wide at the left, converging to the centre line on the right.
      const spread = halfHeight * (1 - t) ** 1.6
      const side = index % 2 === 0 ? -1 : 1
      return place(context, x, centreY + side * spread, size, index)
    })
  },
}

/* ----------------------------------------------------------------- 16 tree */

export const branchingTree: LayoutDefinition = {
  id: 'branching-tree',
  nameKey: 'collage.layouts.branchingTree',
  category: 'tree',
  minCount: 3,
  maxCount: 30,
  recommendedCount: 11,
  aspectSensitivity: 'high',
  seedSensitive: false,
  compute: (context) => {
    const box = contentBox(context)
    const count = Math.max(1, context.count)
    const size = sizeFor(context, 0.14)
    const levels = Math.max(1, Math.ceil(Math.log2(count + 1)))
    const baseY = box.y + box.height - size / 2
    const stepY = levels <= 1 ? 0 : Math.max(0, (box.height - size) / (levels - 1))
    const centreX = box.x + box.width / 2

    const slots: Slot[] = []
    for (let level = 0; level < levels && slots.length < count; level += 1) {
      const nodesAtLevel = Math.min(1 << level, count - slots.length)
      const spread = (box.width - size) / 2
      for (let node = 0; node < nodesAtLevel; node += 1) {
        const offset =
          nodesAtLevel === 1 ? 0 : -spread + (2 * spread * node) / (nodesAtLevel - 1)
        slots.push(place(context, centreX + offset, baseY - stepY * level, size, slots.length))
      }
    }
    return slots
  },
}

/* -------------------------------------------------------------- 17 pyramid */

export const pyramid: LayoutDefinition = {
  id: 'pyramid',
  nameKey: 'collage.layouts.pyramid',
  category: 'grid',
  minCount: 3,
  maxCount: 30,
  recommendedCount: 10,
  aspectSensitivity: 'high',
  seedSensitive: false,
  compute: (context) => {
    const box = contentBox(context)
    const count = Math.max(1, context.count)
    // 1, 2, 3 … rows until the count is exhausted.
    const rows: number[] = []
    let remaining = count
    let width = 1
    while (remaining > 0) {
      const take = Math.min(width, remaining)
      rows.push(take)
      remaining -= take
      width += 1
    }

    const cellHeight = box.height / (rows.length + 0.3)
    const size = Math.max(8, Math.min(cellHeight * 0.9 - context.gap / 2, box.width / (rows.length + 1)))
    const slots: Slot[] = []
    rows.forEach((nodes, rowIndex) => {
      const totalWidth = nodes * (size + context.gap) - context.gap
      const startX = box.x + (box.width - totalWidth) / 2 + size / 2
      for (let node = 0; node < nodes; node += 1) {
        slots.push(
          place(context, startX + node * (size + context.gap), box.y + cellHeight / 2 + rowIndex * cellHeight, size, slots.length),
        )
      }
    })
    return slots
  },
}

/* ------------------------------------------------------- 18 concentric ring */

export const concentricRings: LayoutDefinition = {
  id: 'concentric-rings',
  nameKey: 'collage.layouts.concentricRings',
  category: 'radial',
  minCount: 3,
  maxCount: 30,
  recommendedCount: 13,
  aspectSensitivity: 'low',
  seedSensitive: false,
  compute: (context) => {
    const box = contentBox(context)
    const count = Math.max(1, context.count)
    const centreX = box.x + box.width / 2
    const centreY = box.y + box.height / 2
    const maxRadius = Math.min(box.width, box.height) / 2
    const rings = Math.max(1, numberParam(context.params, 'rings', { min: 1, max: 6, fallback: 0 }) || Math.ceil(Math.sqrt(count) / 1.4))

    const slots: Slot[] = []
    let placed = 0
    for (let ring = 0; ring < rings && placed < count; ring += 1) {
      const radius = (maxRadius * (ring + 1)) / rings
      // Capacity grows with circumference; the last ring absorbs the remainder.
      const capacity = Math.max(1, Math.round((2 * Math.PI * radius) / Math.max(1, maxRadius / 3)))
      const take = ring === rings - 1 ? count - placed : Math.min(capacity, count - placed)
      const size = Math.max(8, Math.min(maxRadius * 0.36, (2 * Math.PI * radius) / Math.max(1, take) * 0.8))
      for (let index = 0; index < take; index += 1) {
        const angle = -Math.PI / 2 + (index * Math.PI * 2) / take + ring * 0.4
        slots.push(
          place(context, centreX + Math.cos(angle) * radius, centreY + Math.sin(angle) * radius, size, placed),
        )
        placed += 1
      }
    }
    return slots
  },
}

/* ------------------------------------------------------------ 19 fan beams */

export const fanBeams: LayoutDefinition = {
  id: 'fan-beams',
  nameKey: 'collage.layouts.fanBeams',
  category: 'radial',
  minCount: 3,
  maxCount: 30,
  recommendedCount: 9,
  aspectSensitivity: 'medium',
  seedSensitive: false,
  compute: (context) => {
    const box = contentBox(context)
    const count = Math.max(1, context.count)
    const size = sizeFor(context, 0.14)
    // Focus sits at the bottom centre; beams sweep upward like a hand fan.
    const focusX = box.x + box.width / 2
    const focusY = box.y + box.height - size / 2
    const length = Math.max(size, box.height - size)
    const sweep = Math.PI * 0.72

    return Array.from({ length: count }, (_, index) => {
      const t = count <= 1 ? 0.5 : index / (count - 1)
      const angle = -Math.PI / 2 - sweep / 2 + sweep * t
      return place(context, focusX + Math.cos(angle) * length, focusY + Math.sin(angle) * length, size, index, (angle * 180) / Math.PI + 90)
    })
  },
}

/* --------------------------------------------------------- 20 petal rosette */

export const petalRing: LayoutDefinition = {
  id: 'petal-ring',
  nameKey: 'collage.layouts.petalRing',
  category: 'radial',
  minCount: 3,
  maxCount: 30,
  recommendedCount: 12,
  aspectSensitivity: 'low',
  seedSensitive: false,
  compute: (context) => {
    const box = contentBox(context)
    const count = Math.max(1, context.count)
    const centreX = box.x + box.width / 2
    const centreY = box.y + box.height / 2
    const maxRadius = Math.min(box.width, box.height) / 2
    const petals = Math.max(3, numberParam(context.params, 'petals', { min: 3, max: 12, fallback: 0 }) || Math.min(8, count))
    const size = Math.max(8, (maxRadius * 1.5) / Math.max(2, Math.ceil(count / petals) + 1))

    return Array.from({ length: count }, (_, index) => {
      const petal = index % petals
      const step = Math.floor(index / petals)
      const petalAngle = (petal * Math.PI * 2) / petals - Math.PI / 2
      const distance = Math.min(maxRadius - size / 2, size * 0.9 * (step + 1))
      // Fold the radius with a cosine so each petal bulges instead of forming a ring.
      const bulge = Math.cos((step + 0.5) * 0.9) * 0.25 + 0.9
      const x = centreX + Math.cos(petalAngle) * distance * bulge
      const y = centreY + Math.sin(petalAngle) * distance * bulge
      return place(context, x, y, size, index, (petalAngle * 180) / Math.PI + 90)
    })
  },
}

/* ---------------------------------------------------------------- 21 shards */

export const shards: LayoutDefinition = {
  id: 'shards',
  nameKey: 'collage.layouts.shards',
  category: 'free',
  minCount: 3,
  maxCount: 30,
  recommendedCount: 11,
  aspectSensitivity: 'high',
  seedSensitive: true,
  compute: (context) => {
    const box = contentBox(context)
    const count = Math.max(1, context.count)
    const columns = Math.max(1, Math.ceil(Math.sqrt(count)))
    const rows = Math.ceil(count / columns)
    const baseWidth = box.width / columns
    const baseHeight = box.height / rows
    const jitter = numberParam(context.params, 'jitter', { min: 0, max: 0.6, fallback: 0.22 })

    return Array.from({ length: count }, (_, index) => {
      const column = index % columns
      const row = Math.floor(index / columns)
      const width = Math.max(8, baseWidth * (1 - jitter * context.random.next()) - context.gap / 2)
      const height = Math.max(8, baseHeight * (1 - jitter * context.random.next()) - context.gap / 2)
      const centreX = box.x + baseWidth * (column + 0.5) + (context.random.next() - 0.5) * baseWidth * jitter
      const centreY = box.y + baseHeight * (row + 0.5) + (context.random.next() - 0.5) * baseHeight * jitter
      const rotation = (context.random.next() - 0.5) * 16
      return clampSlot(
        { x: centreX - width / 2, y: centreY - height / 2, width, height, rotation, depth: index },
        context.width,
        context.height,
      )
    })
  },
}

/* ----------------------------------------------------------------- 22 wave */

export const waveCurve: LayoutDefinition = {
  id: 'wave-curve',
  nameKey: 'collage.layouts.waveCurve',
  category: 'curve',
  minCount: 3,
  maxCount: 30,
  recommendedCount: 10,
  aspectSensitivity: 'high',
  seedSensitive: false,
  compute: (context) => {
    const box = contentBox(context)
    const count = Math.max(1, context.count)
    const size = sizeFor(context, 0.16)
    const rows = Math.max(1, Math.min(3, Math.round(count / 6)))
    const amplitude = Math.max(0, (box.height / rows - size) / 2)
    const slotRows = Array.from({ length: count }, (_, index) => index % rows)

    return Array.from({ length: count }, (_, index) => {
      const t = count <= 1 ? 0.5 : index / (count - 1)
      const row = slotRows[index]
      const rowHeight = box.height / rows
      const centreY = box.y + rowHeight * (row + 0.5) + Math.sin(t * Math.PI * 2 + row * 0.8) * amplitude
      const centreX = box.x + size / 2 + (box.width - size) * t
      return place(context, centreX, centreY, size, index)
    })
  },
}

export const EXTENDED_LAYOUTS: LayoutDefinition[] = [
  hexHoneycomb,
  zigzagPath,
  diagonalStairs,
  mirrorSymmetry,
  hornCurve,
  branchingTree,
  pyramid,
  concentricRings,
  fanBeams,
  petalRing,
  shards,
  waveCurve,
]
