import { int, numIn, o } from '../schema-core'

export const configureSchema = o({
  colors: int(2, 32),
  simplify: numIn(0, 8),
  minArea: int(0, 1024),
})
