import { hex, int, o } from '../schema-core'

export const configureSchema = o({
  width: int(1, 4096),
  height: int(1, 4096),
  blurRadius: int(0, 64),
  background: hex,
})
