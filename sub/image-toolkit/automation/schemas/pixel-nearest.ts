import { int, o } from '../schema-core'

export const configureSchema = o({ factor: int(2, 16) })
