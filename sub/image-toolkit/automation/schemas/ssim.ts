import { hex, int, o } from '../schema-core'

export const configureSchema = o({ windowSize: int(3, 15), background: hex })
