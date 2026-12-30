import { int, o } from '../schema-core'

export const configureSchema = o({ low: int(0, 255), high: int(0, 255) })
