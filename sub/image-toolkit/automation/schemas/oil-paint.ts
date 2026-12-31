import { int, o } from '../schema-core'

export const configureSchema = o({ radius: int(1, 8), intensity: int(2, 64) })
