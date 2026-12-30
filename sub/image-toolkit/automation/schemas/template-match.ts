import { numIn, o } from '../schema-core'

export const configureSchema = o({ threshold: numIn(0, 1) })
