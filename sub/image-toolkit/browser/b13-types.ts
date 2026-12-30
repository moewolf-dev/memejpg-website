import type { BlendAlign, BlendMode } from '../core/blend-modes'
import type { BlurKind } from '../core/blur-detect'
import type { SpriteFrame } from '../core/sprite-split'

export interface B13ProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  mode?: BlendMode
  align?: BlendAlign
  offsetX?: number
  offsetY?: number
  baseWidth?: number
  baseHeight?: number
  topWidth?: number
  topHeight?: number
  blendedPixels?: number
  totalPixels?: number
  frameCount?: number
  frames?: Array<SpriteFrame & { output: string }>
  score?: number
  threshold?: number
  blurred?: boolean
  kind?: BlurKind
  validNeighborhoods?: number
  sampleWidth?: number
  sampleHeight?: number
  transparentPixels?: number
  visiblePixels?: number
  partialPixels?: number
}
