import { int, o } from '../schema-core'

export const configureSchema = o({ levels: int(2, 8) })
