import { int, o } from '../schema-core'

export const configureSchema = o({ tolerance: int(0, 64) })
