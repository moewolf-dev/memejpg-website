import { int, en, o } from '../schema-core'

export const configureSchema = o({ mode: en('manual', 'otsu'), threshold: int(0, 255) })
