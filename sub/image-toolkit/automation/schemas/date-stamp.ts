import { bool, en, hex, int, o, str } from '../schema-core'

export const configureSchema = o({
  position: en('top-left', 'top-right', 'bottom-left', 'bottom-right'),
  fontSize: int(8, 128),
  color: hex,
  opacity: int(10, 100),
  quality: int(50, 100),
  manualDate: str(10, '^(?:\\d{4}[-:]\\d{2}[-:]\\d{2})?$'),
  confirmManualDate: bool,
})
