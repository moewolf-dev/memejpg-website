/**
 * Grid-family layouts (P0: 01–06).
 *
 * Every layout clamps its output with `clampSlot`, so callers can trust that
 * coordinates are finite, positive and inside the canvas.
 */

import {
  booleanParam,
  clampSlot,
  contentBox,
  numberParam,
  type LayoutDefinition,
  type LayoutContext,
  type Slot,
} from '../../types/layout'

function grid(context: LayoutContext, columns: number, rows: number): Slot[] {
  const box = contentBox(context)
  const count = Math.max(1, context.count)
  const cols = Math.max(1, Math.min(columns, count))
  const actualRows = Math.max(1, Math.min(rows, Math.ceil(count / cols)))
  const gap = Math.max(0, context.gap)
  const cellWidth = (box.width - gap * (cols - 1)) / cols
  const cellHeight = (box.height - gap * (actualRows - 1)) / actualRows

  const slots: Slot[] = []
  for (let index = 0; index < count; index += 1) {
    const row = Math.floor(index / cols)
    const column = index % cols
    const itemsInRow = Math.min(cols, count - row * cols)
    // Distribute the leftover width of the final partial row instead of leaving
    // a visible hole at the end of the collage.
    const rowWidth = itemsInRow * cellWidth + (itemsInRow - 1) * gap
    const rowOffset = (box.width - rowWidth) / 2

    slots.push(
      clampSlot(
        {
          x: box.x + rowOffset + column * (cellWidth + gap),
          y: box.y + row * (cellHeight + gap),
          width: cellWidth,
          height: cellHeight,
          rotation: 0,
          depth: index,
        },
        context.width,
        context.height,
      ),
    )
  }
  return slots
}

export const freeGrid: LayoutDefinition = {
  id: 'free-grid',
  nameKey: 'collage.layouts.freeGrid',
  category: 'grid',
  minCount: 1,
  maxCount: 30,
  recommendedCount: 9,
    aspectSensitivity: 'low',
    seedSensitive: false,
  compute: (context) => {
    const box = contentBox(context)
    const count = Math.max(1, context.count)
    const aspect = box.width / box.height
    // Aim for cells that are close to square regardless of canvas aspect.
    const columns = Math.max(1, Math.min(count, Math.round(Math.sqrt(count * aspect))))
    return grid(context, columns, Math.ceil(count / columns))
  },
}

export const ladderGrid123: LayoutDefinition = {
  id: 'ladder-123',
  nameKey: 'collage.layouts.ladder123',
  category: 'grid',
  minCount: 3,
  maxCount: 18,
  recommendedCount: 6,
    aspectSensitivity: 'medium',
    seedSensitive: false,
  compute: (context) => {
    const box = contentBox(context)
    const gap = Math.max(0, context.gap)
    const pattern = [1, 2, 3]
    const count = Math.max(1, context.count)

    // Rows follow the 1-2-3 rhythm and repeat vertically when more than six
    // images are requested, so the layout never silently drops images.
    const rows: number[] = []
    let remaining = count
    while (remaining > 0) {
      const perRow = Math.min(pattern[rows.length % pattern.length], remaining)
      rows.push(perRow)
      remaining -= perRow
    }

    const rowHeight = (box.height - gap * (rows.length - 1)) / rows.length
    const slots: Slot[] = []
    let placed = 0

    rows.forEach((perRow, rowIndex) => {
      const width = (box.width - gap * (perRow - 1)) / perRow
      for (let column = 0; column < perRow; column += 1) {
        slots.push(
          clampSlot(
            {
              x: box.x + column * (width + gap),
              y: box.y + rowIndex * (rowHeight + gap),
              width,
              height: rowHeight,
              rotation: 0,
              depth: placed,
            },
            context.width,
            context.height,
          ),
        )
        placed += 1
      }
    })
    return slots
  },
}

export const nineGrid: LayoutDefinition = {
  id: 'nine-grid',
  nameKey: 'collage.layouts.nineGrid',
  category: 'grid',
  minCount: 1,
  maxCount: 9,
  recommendedCount: 9,
    aspectSensitivity: 'low',
    seedSensitive: false,
  compute: (context) => grid(context, 3, 3),
}

export const horizontalStrip: LayoutDefinition = {
  id: 'horizontal-strip',
  nameKey: 'collage.layouts.horizontalStrip',
  category: 'grid',
  minCount: 1,
  maxCount: 30,
  recommendedCount: 5,
    aspectSensitivity: 'high',
    seedSensitive: false,
  compute: (context) => grid(context, Math.max(1, context.count), 1),
}

export const verticalStrip: LayoutDefinition = {
  id: 'vertical-strip',
  nameKey: 'collage.layouts.verticalStrip',
  category: 'grid',
  minCount: 1,
  maxCount: 30,
  recommendedCount: 5,
    aspectSensitivity: 'high',
    seedSensitive: false,
  compute: (context) => grid(context, 1, Math.max(1, context.count)),
}

export const masonryGrid: LayoutDefinition = {
  id: 'masonry',
  nameKey: 'collage.layouts.masonry',
  category: 'grid',
  minCount: 2,
  maxCount: 30,
  recommendedCount: 9,
    aspectSensitivity: 'medium',
    seedSensitive: false,
  compute: (context) => {
    const box = contentBox(context)
    const gap = Math.max(0, context.gap)
    const columns = numberParam(context.params, 'columns', { min: 2, max: 6, fallback: 3 })
    const jitter = booleanParam(context.params, 'vary', true)
    const columnWidth = (box.width - gap * (columns - 1)) / columns

    // Random but stable height ratios per column, normalised so each column fills
    // the canvas exactly (a masonry wall, not a ragged edge).
    const perColumn = Array.from({ length: columns }, () => 0)
    for (let index = 0; index < context.count; index += 1) {
      perColumn[index % columns] += 1
    }

    const ratios: number[][] = perColumn.map((items) =>
      Array.from({ length: items }, () => (jitter ? 0.6 + context.random.next() * 0.8 : 1)),
    )
    const heights: number[][] = ratios.map((list) => {
      const total = list.reduce((sum, value) => sum + value, 0)
      const available = box.height - gap * Math.max(0, list.length - 1)
      return list.map((value) => (available * value) / total)
    })

    const slots: Slot[] = []
    const cursor = Array.from({ length: columns }, () => 0)
    for (let index = 0; index < context.count; index += 1) {
      const column = index % columns
      const row = Math.floor(index / columns)
      const height = heights[column][row] ?? columnWidth
      slots.push(
        clampSlot(
          {
            x: box.x + column * (columnWidth + gap),
            y: box.y + cursor[column],
            width: columnWidth,
            height,
            rotation: 0,
            depth: index,
          },
          context.width,
          context.height,
        ),
      )
      cursor[column] += height + gap
    }
    return slots
  },
}

export const GRID_LAYOUTS: LayoutDefinition[] = [
  freeGrid,
  ladderGrid123,
  nineGrid,
  horizontalStrip,
  verticalStrip,
  masonryGrid,
]
