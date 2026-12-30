import { bool, hex, o } from '../schema-core'

export const configureSchema = o({ maskable: bool, background: hex })
