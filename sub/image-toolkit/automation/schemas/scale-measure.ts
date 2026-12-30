import { num, numIn, str, o } from '../schema-core'

export const configureSchema = o({
    reference: o(
      { x1: num, y1: num, x2: num, y2: num },
      ['x1', 'y1', 'x2', 'y2'],
    ),
    unitLength: numIn(0, 1000000000, true),
    unit: str(8, '^[A-Za-z]{1,8}$'),
    segments: {
      type: 'array',
      maxItems: 20,
      items: o(
        {
          name: str(64),
          x1: num,
          y1: num,
          x2: num,
          y2: num,
        },
        ['x1', 'y1', 'x2', 'y2'],
      ),
    },
  })
