import { int, o } from '../schema-core'

export const configureSchema = o({
  corners: {
    type: ['array', 'null'],
    minItems: 4,
    maxItems: 4,
    items: {
      type: 'object',
      properties: {
        x: { type: 'number', minimum: 0, maximum: 1 },
        y: { type: 'number', minimum: 0, maximum: 1 },
      },
      required: ['x', 'y'],
      additionalProperties: false,
    },
  },
  outputWidth: int(0, 4096),
  outputHeight: int(0, 4096),
})
