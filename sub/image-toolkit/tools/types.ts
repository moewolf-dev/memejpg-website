import type { ToolkitApiPrefix, ToolkitApiTool } from '../automation/schema-core'
import type { B14ProcessedResult } from '../browser/b14-types'
import type { BatchFailure } from '../composables/useBatchWorkbench'

export type B14Tool =
  | 'add-border'
  | 'duotone'
  | 'alpha-extract'
  | 'sprite-pack'
  | 'exposure-detect'
  | 'scale-measure'
  | 'percent-crop'
  | 'rotate-expand'
  | 'channel-merge'
  | 'mask-coverage'
  | 'median-denoise'
  | 'alpha-mask'
  | 'histogram-equalize'
  | 'emboss'
  | 'connected-components'
  | 'dither'
  | 'clahe'
  | 'sha256-dedupe'
  | 'blend-modes'
  | 'sprite-split'
  | 'blur-detect'
  | 'warp-polar'
  | 'cmyk-separation'
  | 'damaged-detect'
  | 'levels'
  | 'defringe'
  | 'template-match'
  | 'edge-detect'
  | 'alpha-shadow'
  | 'ssim'
  | 'perspective-straighten'
  | 'mask-composite'
  | 'phash-group'
  | 'responsive-pack'
  | 'deskew'
  | 'posterize'
  | 'multipage-tiff'
  | 'oil-paint'
  | 'reflection'
  | 'images-to-pdf'
  | 'alpha-feather'
  | 'adaptive-threshold'
  | 'tiff-split'
  | 'motion-blur'
  | 'sketch'
  | 'png-palette-quantize'
  | 'frames-to-gif'
  | 'pixel-grid'
  | 'png-lossless-optimize'
  | 'blur-background'
  | 'gaussian-blur'
  | 'gif-edit'
  | 'vector-trace'
  | 'thumbhash'
  | 'svg-rasterize'
  | 'svg-optimize'
  | 'date-stamp'

export interface B14Config {
  centerX?: number
  centerY?: number
  outWidth?: number
  outHeight?: number
  clipLimit?: number
  tiles?: number
  top?: number
  right?: number
  bottom?: number
  left?: number
  color?: string
  transparent?: boolean
  shadow?: string
  highlight?: string
  maxWidth?: number
  padding?: number
  low?: number
  high?: number
  reference?: { x1: number; y1: number; x2: number; y2: number }
  unitLength?: number
  unit?: string
  segments?: Array<{ name: string; x1: number; y1: number; x2: number; y2: number }>
  x?: number
  y?: number
  width?: number
  height?: number
  angle?: number
  alpha?: boolean
  mode?: string
  align?: string
  frames?: Array<{ name: string; x: number; y: number; w: number; h: number }>
  threshold?: number
  levels?: number
  inputMin?: number
  inputMax?: number
  outputMin?: number
  outputMax?: number
  gamma?: number
  radius?: number
  lowThreshold?: number
  highThreshold?: number
  opacity?: number
  offsetX?: number
  offsetY?: number
  blurRadius?: number
  background?: string
  windowSize?: number
  corners?: Array<{ x: number; y: number }> | null
  outputWidth?: number
  outputHeight?: number
  bits?: number
  widths?: number[]
  format?: string
  quality?: number
  auto?: boolean
  heightPercent?: number
  gap?: number
  intensity?: number
  pageSize?: string
  orientation?: string
  marginMm?: number
  blockSize?: number
  offset?: number
  length?: number
  colors?: number
  transparency?: string
  delayMs?: number
  loop?: number
  scale?: number
  labelEvery?: number
  sigma?: number
  boundary?: string
  startFrame?: number
  endFrame?: number
  reverse?: boolean
  speed?: number
  frameStep?: number
  simplify?: number
  minArea?: number
  precision?: number
  position?: string
  fontSize?: number
  manualDate?: string
  confirmManualDate?: boolean
}

export interface B14Entry {
  id: string
  file: File
}

export interface B14ResultContext {
  result: B14ProcessedResult
  results: B14ProcessedResult[]
  failures: BatchFailure[]
  config: B14Config
  prefix: string
  t: (key: string, params?: Record<string, unknown>) => string
}

export interface B14ActionContext {
  selectedResult: B14ProcessedResult | null
  results: B14ProcessedResult[]
  failures: BatchFailure[]
  config: B14Config
  prefix: string
  t: (key: string, params?: Record<string, unknown>) => string
  downloadResult: (result: B14ProcessedResult) => void
}

export interface B14Action {
  testId: string
  label: string
  visible: boolean
  onClick: () => void
}

export interface B14ResultExtra {
  tag: 'pre' | 'p'
  testId: string
  className: string
  text: (ctx: B14ResultContext) => string
  visible?: (ctx: B14ResultContext) => boolean
}

export interface B14ResultSpec {
  dimensions?: boolean
  summary?: (ctx: B14ResultContext) => string
  extras?: B14ResultExtra[]
}

export interface B14PickerSpec {
  mode: 'single' | 'append' | 'replace'
  maxFiles?: number
  accept?: string
  validate?: (file: File) => boolean
}

export interface B14ToolSpec {
  tool: B14Tool
  apiTool: ToolkitApiTool
  prefix: string
  apiPrefix: ToolkitApiPrefix
  picker: B14PickerSpec
  exactTwo?: boolean
  exactFiles?: number
  preview?: boolean
  configureSchema: Record<string, unknown>
  initialConfig: () => B14Config
  normalizeConfig: (input: unknown, base: B14Config) => { config: B14Config; warnings: Array<{ field: string; reason: string }> }
  processFile: (
    entry: B14Entry,
    config: B14Config,
    usedNames: Set<string>,
    context?: { isCancelled: () => boolean },
  ) => Promise<B14ProcessedResult>
  processEntries?: (
    entries: B14Entry[],
    config: B14Config,
    usedNames: Set<string>,
    context: { isCancelled: () => boolean },
  ) => Promise<B14ProcessedResult[]>
  minFiles?: number
  capabilities: (config: B14Config) => Record<string, unknown>
  result?: B14ResultSpec
  actions?: (ctx: B14ActionContext) => B14Action[]
}
