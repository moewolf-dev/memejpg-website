import { en, int, numIn, o } from '../schema-core'

export const configureSchema = o({
  pageSize: en('a4', 'letter'),
  orientation: en('portrait', 'landscape'),
  marginMm: int(0, 50),
  quality: numIn(0.5, 1),
})
