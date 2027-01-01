import { int, numIn, o } from '../schema-core'

export const configureSchema = o({ angle: numIn(0, 180), length: int(1, 64) })
