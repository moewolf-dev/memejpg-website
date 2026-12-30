import { bool, en, o } from '../schema-core'

export const configureSchema = o({ mode: en('gps', 'all'), fixOrientation: bool, keepColorProfile: bool })
