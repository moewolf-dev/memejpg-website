import { int, o } from '../schema-core'

export const configureSchema = o({ radius: int(1, 12), amount: int(0, 300), threshold: int(0, 255) })
