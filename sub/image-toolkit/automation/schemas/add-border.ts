import { bool, hex, int, o } from '../schema-core'

export const configureSchema = o({ top: int(0, 4096), right: int(0, 4096), bottom: int(0, 4096), left: int(0, 4096), color: hex, transparent: bool })
