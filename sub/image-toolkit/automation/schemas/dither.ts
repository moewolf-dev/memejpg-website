import { en, o } from '../schema-core'

export const configureSchema = o({ mode: en('bayer', 'floyd-steinberg'), levels: { type: 'integer', enum: [2, 4, 8] } })
