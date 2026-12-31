import { bool, hex, numIn, o } from '../schema-core'

export const configureSchema = o({
  auto: bool,
  angle: numIn(-45, 45),
  background: hex,
})
