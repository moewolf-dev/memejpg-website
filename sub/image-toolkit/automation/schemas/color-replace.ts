import { hex, int, o } from '../schema-core'

export const configureSchema = o({ target: hex, replacement: hex, tolerance: int(0, 100) })
