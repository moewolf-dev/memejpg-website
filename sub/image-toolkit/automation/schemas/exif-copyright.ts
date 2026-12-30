import { str, o } from '../schema-core'

export const configureSchema = o({ artist: str(256), copyright: str(256) })
