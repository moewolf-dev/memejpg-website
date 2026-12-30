import { hex, int, en, o } from '../schema-core'

export const configureSchema = o({ keyColor: hex, tolerance: int(0, 100), edgeMode: en('hard', 'soft', 'despill'), softness: int(0, 100) })
