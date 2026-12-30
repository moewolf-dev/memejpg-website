import { int, numIn, o } from '../schema-core'

export const configureSchema = o({ clipLimit: numIn(1, 10), tiles: int(2, 16) })
