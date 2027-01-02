import { en, numIn, int, o } from '../schema-core'

export const configureSchema = o({
  sigma: numIn(0.1, 16),
  radius: int(1, 32),
  boundary: en('clamp', 'reflect', 'wrap'),
})
