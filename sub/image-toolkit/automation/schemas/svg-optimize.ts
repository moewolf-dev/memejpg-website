import { int, o } from '../schema-core'

export const configureSchema = o({
  precision: int(0, 4),
})
