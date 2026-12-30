import { hex, int, intMin, en, o } from '../schema-core'

export const configureSchema = o({
    mode: en('solid', 'pixelate', 'blur'),
    color: hex,
    strength: int(2, 64),
    regions: {
      type: 'array',
      maxItems: 20,
      items: o(
        { x: intMin(0), y: intMin(0), width: intMin(1), height: intMin(1) },
        ['x', 'y', 'width', 'height'],
        true,
      ),
    },
  })
