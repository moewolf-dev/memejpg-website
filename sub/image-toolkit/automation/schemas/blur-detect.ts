import { int, o } from '../schema-core'

export const configureSchema = o({ threshold: int(0, 100000) })
