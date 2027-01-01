import { int, o } from '../schema-core'

export const configureSchema = o({
  scale: int(4, 64),
  labelEvery: int(1, 16),
})
