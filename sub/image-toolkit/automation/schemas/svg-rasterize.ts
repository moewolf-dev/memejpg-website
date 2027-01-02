import { int, numIn, o, str } from '../schema-core'

export const configureSchema = o({
  width: int(1, 4096),
  scale: numIn(0.1, 8),
  background: str(11, '^(transparent|#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?)$'),
})
