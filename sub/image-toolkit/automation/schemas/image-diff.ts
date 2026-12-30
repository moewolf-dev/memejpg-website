import { hex, numIn, en, o } from '../schema-core'

export const configureSchema = o({ threshold: numIn(0, 1), diffColor: hex, mismatch: en('reject', 'pad') })
