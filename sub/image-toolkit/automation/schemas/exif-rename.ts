import { bool, str, o } from '../schema-core'

export const configureSchema = o({ prefix: str(32), includeOriginalName: bool })
