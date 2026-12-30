import { en, o } from '../schema-core'

export const configureSchema = o({ fit: en('cover', 'contain'), format: en('png', 'jpeg') })
