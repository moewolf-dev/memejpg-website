import { int, en, o } from '../schema-core'

export const configureSchema = o({ strength: int(1, 20), boundary: en('clamp', 'wrap'), green: en('opengl', 'directx') })
