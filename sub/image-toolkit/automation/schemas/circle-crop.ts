import { int, en, o } from '../schema-core'

export const configureSchema = o({ shape: en('circle', 'rounded'), radius: int(0, 50), offsetX: int(0, 100), offsetY: int(0, 100) })
