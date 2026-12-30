export interface B11ProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  inputWidth?: number
  inputHeight?: number
  top?: number
  right?: number
  bottom?: number
  left?: number
  color?: string
  transparent?: boolean
  borderPixels?: number
  shadow?: string
  highlight?: string
  alphaPreserved?: boolean
  transparentPixels?: number
  partialPixels?: number
  opaquePixels?: number
  totalPixels: number
}
