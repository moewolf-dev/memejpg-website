import { en, int, o } from '../schema-core'

export const configureSchema = o({
  colors: int(2, 256),
  transparency: en('keep', 'binary', 'flatten'),
})
