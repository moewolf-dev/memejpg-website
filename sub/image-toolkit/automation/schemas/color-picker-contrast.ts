import { hex, en, o } from '../schema-core'

export const configureSchema = o({ backdrop: hex, text: hex, background: hex, active: en('text', 'background') })
