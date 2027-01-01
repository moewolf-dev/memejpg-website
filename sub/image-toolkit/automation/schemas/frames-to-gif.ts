import { bool, hex, int, o } from '../schema-core'

export const configureSchema = o({
  delayMs: int(10, 10000),
  loop: int(0, 65535),
  transparent: bool,
  background: hex,
})
