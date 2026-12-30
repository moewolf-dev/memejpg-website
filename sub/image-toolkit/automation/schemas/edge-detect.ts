import { int, o } from '../schema-core'

export const configureSchema = o({ lowThreshold: int(0, 255), highThreshold: int(0, 255) })
