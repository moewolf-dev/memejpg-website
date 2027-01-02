import { bool, int, numIn, o } from '../schema-core'

export const configureSchema = o({
  startFrame: int(1, 100),
  endFrame: int(0, 100),
  reverse: bool,
  speed: numIn(0.25, 4),
  frameStep: int(1, 10),
  loop: int(0, 65535),
})
