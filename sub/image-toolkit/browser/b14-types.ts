import type { ConnectedComponentStat } from '../core/connected-components'
import type { CmykChannelKey, CmykReport } from '../core/cmyk-separation'
import type { DamageReport } from '../core/damaged-detect'
import type { DefringeReport } from '../core/defringe'
import type { EdgeReport } from '../core/edge-detect'
import type { LevelsReport } from '../core/levels'
import type { ShadowReport } from '../core/alpha-shadow'
import type { SsimSummary } from '../core/ssim'
import type { StraightenReport } from '../core/perspective-straighten'
import type { MaskCompositeReport } from '../core/mask-composite'
import type { PhashGroupReport } from '../core/phash-group'
import type { ResponsiveReport } from '../core/responsive-pack'
import type { DeskewReport } from '../core/deskew'
import type { PosterizeReport } from '../core/posterize'
import type { TiffReport } from '../core/multipage-tiff'
import type { OilReport } from '../core/oil-paint'
import type { ReflectionReport } from '../core/reflection'
import type { PdfReport } from '../core/images-to-pdf'
import type { FeatherReport } from '../core/alpha-feather'
import type { AdaptiveThresholdReport } from '../core/adaptive-threshold'
import type { TiffSplitReport } from '../core/tiff-split'
import type { MotionReport } from '../core/motion-blur'
import type { SketchReport } from '../core/sketch'
import type { PaletteQuantizeReport } from '../core/png-palette-quantize'
import type { FramesToGifReport } from '../core/frames-to-gif'
import type { PixelGridReport } from '../core/pixel-grid'
import type { PngLosslessOptimizeReport } from '../core/png-lossless-optimize'
import type { BlurBackgroundReport } from '../core/blur-background'
import type { GaussianReport } from '../core/gaussian-blur'
import type { GifEditReport } from '../core/gif-edit'
import type { VectorTraceReport } from '../core/vector-trace'
import type { ThumbHashReport } from '../core/thumbhash'
import type { SvgRasterizeReport } from '../core/svg-rasterize'
import type { SvgOptimizeReport } from '../core/svg-optimize'
import type { DateStampReport } from '../core/date-stamp'
import type { MatchReport } from '../core/template-match'
import type { DedupeReport } from '../core/sha256-dedupe'
import type { ScaleMeasureResult, ScaleMeasurement } from '../core/scale-measure'
import type { SpriteFrame } from '../core/sprite-split'
import type { WarpPolarResult } from '../core/warp-polar'

export interface B14ProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  frameCount?: number
  frames?: SpriteFrame[]
  sourceCount?: number
  padding?: number
  maxWidth?: number
  low?: number
  high?: number
  totalPixels?: number
  transparentPixels?: number
  partialPixels?: number
  opaquePixels?: number
  evaluatedPixels?: number
  highlightPixels?: number
  shadowPixels?: number
  normalPixels?: number
  highlightRatio?: number
  shadowRatio?: number
  luma?: string
  alphaSemantics?: string
  highlightMarker?: string
  shadowMarker?: string
  unit?: string
  unitLength?: number
  unitsPerPixel?: number
  referencePixelLength?: number
  reference?: ScaleMeasureResult['reference']
  measurementCount?: number
  measurements?: ScaleMeasurement[]
  assumptions?: string
  tool?: string
  version?: string
  deviceIndependent?: boolean
  sourceWidth?: number
  sourceHeight?: number
  rect?: { x: number; y: number; width: number; height: number }
  channels?: number
  hasAlpha?: boolean
  partialAlphaPixels?: number
  mode?: string
  align?: string
  offsetX?: number
  offsetY?: number
  baseWidth?: number
  baseHeight?: number
  topWidth?: number
  topHeight?: number
  blendedPixels?: number
  score?: number
  threshold?: number
  blurred?: boolean
  kind?: string
  validNeighborhoods?: number
  sampleWidth?: number
  sampleHeight?: number
  visiblePixels?: number
  top?: number
  right?: number
  bottom?: number
  left?: number
  color?: string
  transparent?: boolean
  shadow?: string
  highlight?: string
  alphaPreserved?: boolean
  angle?: number
  background?: string
  interpolation?: string
  mappedPixels?: number
  backgroundPixels?: number
  semiTransparentPixels?: number
  transparentRatio?: number
  semiTransparentRatio?: number
  opaqueRatio?: number
  nonzeroAlphaPixels?: number
  nonzeroRatio?: number
  boundingBox?: { x: number; y: number; width: number; height: number } | null
  modifiedPixels?: number
  operations?: number
  totalComponents?: number
  foregroundPixels?: number
  components?: ConnectedComponentStat[]
  reportBlob?: Blob
  reportName?: string
  textBlob?: Blob
  textName?: string
  levels?: number
  clipLimit?: number
  tiles?: number
  tileWidth?: number
  tileHeight?: number
  csvBlob?: Blob
  csvName?: string
  dedupe?: DedupeReport
  polar?: Omit<WarpPolarResult, 'data'>
  cmyk?: CmykReport
  cmykFiles?: Array<{ key: CmykChannelKey; name: string; bytes: number; blob: Blob }>
  cmykZip?: Blob
  damaged?: DamageReport
  levelsReport?: LevelsReport
  defringe?: DefringeReport
  match?: MatchReport
  edge?: EdgeReport
  shadowReport?: ShadowReport
  ssim?: SsimSummary
  straighten?: StraightenReport
  maskComposite?: MaskCompositeReport
  phash?: PhashGroupReport
  responsive?: ResponsiveReport
  deskew?: DeskewReport
  posterize?: PosterizeReport
  tiff?: TiffReport
  oilPaint?: OilReport
  reflection?: ReflectionReport
  pdf?: PdfReport
  feather?: FeatherReport
  adaptive?: AdaptiveThresholdReport
  tiffSplit?: TiffSplitReport
  motion?: MotionReport
  sketch?: SketchReport
  quant?: PaletteQuantizeReport
  gifSeq?: FramesToGifReport
  pixelGrid?: PixelGridReport
  pngOptimize?: PngLosslessOptimizeReport
  blurBg?: BlurBackgroundReport
  gaussian?: GaussianReport
  gifEdit?: GifEditReport
  trace?: VectorTraceReport
  thumbHash?: ThumbHashReport
  svgRaster?: SvgRasterizeReport
  svgOptimize?: SvgOptimizeReport
  dateStamp?: DateStampReport
}
