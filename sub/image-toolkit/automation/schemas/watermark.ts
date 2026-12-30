import { bool, hex, int, en, str, o } from '../schema-core'

export const configureSchema = o({
    type: en('text', 'image'),
    text: str(200),
    fontSize: int(8, 200),
    color: hex,
    opacity: int(0, 100),
    rotation: int(-180, 180),
    position: en('top-left', 'top-right', 'bottom-left', 'bottom-right', 'center'),
    tile: bool,
    scale: int(5, 200),
  })
