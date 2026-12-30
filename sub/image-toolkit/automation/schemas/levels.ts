import { int, numIn, o } from '../schema-core'

export const configureSchema = o({
  inputMin: int(0, 255),
  inputMax: int(0, 255),
  outputMin: int(0, 255),
  outputMax: int(0, 255),
  gamma: numIn(0.1, 10),
})
