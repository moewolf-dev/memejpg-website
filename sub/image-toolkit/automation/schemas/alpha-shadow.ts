import { hex, int, numIn, o } from '../schema-core'

export const configureSchema = o({
  color: hex,
  opacity: numIn(0, 100),
  offsetX: int(-1024, 1024),
  offsetY: int(-1024, 1024),
  blurRadius: int(0, 10),
})
