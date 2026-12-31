import { int, o } from '../schema-core'

export const configureSchema = o({
  bits: { type: 'integer', enum: [4, 8, 12, 16] },
  threshold: int(0, 256),
})
