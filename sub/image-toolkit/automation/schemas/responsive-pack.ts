import { en, int, numIn, o } from '../schema-core'

export const configureSchema = o({
  widths: {
    type: 'array',
    minItems: 1,
    maxItems: 8,
    items: int(1, 4096),
  },
  format: en('png', 'jpeg', 'webp'),
  quality: numIn(0.1, 1),
})
