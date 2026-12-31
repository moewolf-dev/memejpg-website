import { int, o } from '../schema-core'

export const configureSchema = o({ blockSize: int(3, 31), offset: int(-20, 20) })
