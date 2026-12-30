import { int, numIn, o } from '../schema-core'

export const configureSchema = o({ centerX: numIn(0, 100), centerY: numIn(0, 100), outWidth: int(1, 2048), outHeight: int(1, 2048) })
