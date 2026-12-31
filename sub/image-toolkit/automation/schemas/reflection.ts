import { int, o } from '../schema-core'

export const configureSchema = o({
  gap: int(0, 1024),
  heightPercent: int(1, 100),
  opacity: int(0, 100),
})
