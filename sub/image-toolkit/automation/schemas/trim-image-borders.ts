import { int, en, o } from '../schema-core'

export const configureSchema = o({ mode: en('transparent', 'color'), tolerance: int(0, 255), format: en('auto', 'png', 'jpeg') })
