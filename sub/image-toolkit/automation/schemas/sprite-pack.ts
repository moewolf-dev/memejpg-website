import { int, o } from '../schema-core'

export const configureSchema = o({ maxWidth: int(4, 8192), padding: int(0, 16) })
