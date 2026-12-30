import { int, en, o } from '../schema-core'

export const configureSchema = o({ height: int(64, 4096), format: en('png', 'jpeg') })
