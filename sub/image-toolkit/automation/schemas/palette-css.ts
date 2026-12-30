import { int, o } from '../schema-core'

export const configureSchema = o({ count: int(2, 10) })
