import { int, o } from '../schema-core'

export const configureSchema = o({ componentX: int(1, 9), componentY: int(1, 9) })
