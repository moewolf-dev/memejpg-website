import { hex, en, o } from '../schema-core'

export const configureSchema = o({ background: hex, format: en('png', 'jpeg') })
