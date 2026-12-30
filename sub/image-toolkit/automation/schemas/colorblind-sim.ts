import { bool, en, o } from '../schema-core'

export const configureSchema = o({ type: en('protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia'), anomalize: bool })
