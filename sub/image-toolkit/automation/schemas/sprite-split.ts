import { intMin, str, o } from '../schema-core'

export const configureSchema = o({
    frames: {
      type: 'array',
      minItems: 1,
      maxItems: 128,
      items: o(
        {
          name: str(60, '^[A-Za-z0-9][A-Za-z0-9._-]*$'),
          x: intMin(0),
          y: intMin(0),
          w: intMin(1),
          h: intMin(1),
        },
        ['name', 'x', 'y', 'w', 'h'],
      ),
    },
  })
