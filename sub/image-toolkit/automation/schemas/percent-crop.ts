import { numIn, o } from '../schema-core'

export const configureSchema = o({
    x: numIn(0, 100),
    y: numIn(0, 100),
    width: numIn(0, 100, true),
    height: numIn(0, 100, true),
  })
