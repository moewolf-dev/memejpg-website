import { MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_FILES, MAX_TOOLKIT_PIXELS } from '../browser/image-io'

export const TOOLKIT_API_VERSION = '1.0'

export type ToolkitApiTool =
  | 'exif-cleaner'
  | 'trim-image-borders'
  | 'image-diff'
  | 'image-size-report'
  | 'nine-grid-slice'
  | 'colorblind-sim'
  | 'region-mosaic'
  | 'palette-css'
  | 'blurhash'
  | 'icc-viewer'
  | 'color-replace'
  | 'animation-frames'
  | 'extract-thumbnail'
  | 'histogram-view'
  | 'watermark'
  | 'metadata-compare'
  | 'unsharp-mask'
  | 'chroma-key'
  | 'exif-rename'
  | 'long-image-slice'
  | 'rgb-split'
  | 'magic-format-detect'
  | 'flatten-background'
  | 'pixel-nearest'
  | 'circle-crop'
  | 'threshold'
  | 'color-picker-contrast'
  | 'exif-copyright'
  | 'batch-flip'
  | 'normal-map'
  | 'add-border'
  | 'duotone'
  | 'alpha-extract'
  | 'color-correct'
  | 'pwa-icons'
  | 'blank-detect'
  | 'blend-modes'
  | 'sprite-split'
  | 'blur-detect'
  | 'sprite-pack'
  | 'exposure-detect'
  | 'scale-measure'
  | 'percent-crop'
  | 'channel-merge'
  | 'rotate-expand'
  | 'mask-coverage'
  | 'median-denoise'
  | 'alpha-mask'
  | 'histogram-equalize'
  | 'emboss'
  | 'connected-components'
  | 'dither'
  | 'clahe'
  | 'sha256-dedupe'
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
export type ToolkitApiPrefix = 'EXIF' | 'TRIM' | 'DIFF' | 'SIZE' | 'SLICE' | 'COLOR' | 'MOSAIC' | 'PALETTE' | 'BLUR' | 'ICC' | 'REPLACE' | 'FRAMES' | 'THUMB' | 'HIST' | 'WATERMARK' | 'META' | 'USM' | 'CHROMA' | 'RENAME' | 'LONGSLICE' | 'RGB' | 'MAGIC' | 'FLATTEN' | 'PIXEL' | 'CROP' | 'THRESH' | 'CONTRAST' | 'COPYRIGHT' | 'FLIP' | 'NORMAL' | 'BORDER' | 'DUOTONE' | 'ALPHA' | 'CORRECT' | 'PWA' | 'BLANK' | 'BLEND' | 'SPRITE' | 'FOCUS' | 'PACK' | 'EXPOSE' | 'SCALE' | 'MERGE' | 'ROTATE' | 'MASK' | 'MEDIAN' | 'ALPHAMASK' | 'HISTEQ' | 'EMBOSS' | 'CC' | 'DITHER' | 'CLAHE' | 'SHA256' | 'POLAR' | 'CMYK' | 'DAMAGE' | 'LEVELS' | 'DEFRINGE' | 'MATCH' | 'EDGE' | 'SHADOW' | 'SSIM' | 'STRAIGHTEN' | 'MASKCOMP' | 'PHASH' | 'RESP' | 'DESKEW' | 'POSTERIZE' | 'TIFF' | 'OIL' | 'REFLECT' | 'PDF' | 'FEATHER' | 'ADAPTIVE' | 'TIFFSPLIT' | 'MOTION' | 'SKETCH' | 'QUANT' | 'GIFSEQ' | 'PGRID' | 'PNGOPT' | 'BLURBG' | 'GAUSS' | 'GIFEDIT' | 'TRACE' | 'THASH' | 'SVGRASTER' | 'SVGOPT' | 'DATESTAMP'

export interface ToolkitMethodDescriptor {
  name: string
  kind: 'read' | 'write'
  summary: string
  input: Record<string, unknown>
}

export const emptyInput = { type: 'object', properties: {}, additionalProperties: false }
export const bool = { type: 'boolean' }
export const num = { type: 'number' }
export const hex = { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' }
export const int = (minimum: number, maximum: number) => ({ type: 'integer', minimum, maximum })
export const numIn = (minimum: number, maximum: number, exclusive = false) => ({ type: 'number', ...(exclusive ? { exclusiveMinimum: minimum } : { minimum }), maximum })
export const intMin = (minimum: number) => ({ type: 'integer', minimum })
export const en = (...values: string[]) => ({ enum: values })
export const str = (maxLength: number, pattern?: string) => ({ type: 'string', maxLength, ...(pattern ? { pattern } : {}) })
export const o = (properties: Record<string, unknown>, required?: string[], allowExtra = false) => ({
  type: 'object',
  properties,
  ...(required ? { required } : {}),
  ...(allowExtra ? {} : { additionalProperties: false }),
})

export const toolkitLimits = {
  maxFiles: MAX_TOOLKIT_FILES,
  maxFileBytes: MAX_TOOLKIT_FILE_BYTES,
  maxPixels: MAX_TOOLKIT_PIXELS,
  maxEdge: MAX_TOOLKIT_EDGE,
} as const

const method = (name: string, kind: 'read' | 'write', summary: string, input: Record<string, unknown> = emptyInput): ToolkitMethodDescriptor => ({ name, kind, summary, input })

export function toolkitMethods(tool: ToolkitApiTool, configureSchema: Record<string, unknown> = emptyInput): ToolkitMethodDescriptor[] {
  const methods: ToolkitMethodDescriptor[] = [
    method('capabilities', 'read', 'List input formats, limits, current files and whether this tool can process now.'),
    method('getConfig', 'read', 'Read a copy of the current tool configuration.'),
    method('configure', 'write', 'Partially update configuration. Invalid values are ignored or clamped and warnings are returned.', { type: 'object', properties: configureSchema, additionalProperties: false }),
    method('listFiles', 'read', 'List files already authorised by the user. Local paths are never exposed.'),
  ]
  if (tool === 'exif-cleaner' || tool === 'color-picker-contrast') {
    methods.push(method('inspect', 'read', 'Return parsed metadata for the selected files (no paths, no image bytes).'))
  }
  methods.push(
    method('process', 'write', 'Start processing the selected and authorised files with the current config or a config patch.', { type: 'object', properties: { config: { type: 'object', description: 'Optional partial configuration applied before processing.' } } }),
    method('getJob', 'read', 'Read status, progress, failures and result metadata for a process job.', { type: 'object', properties: { jobId: { type: 'string' } }, required: ['jobId'] }),
    method('cancel', 'write', 'Request cancellation of a running job at the next safe boundary.', { type: 'object', properties: { jobId: { type: 'string' } }, required: ['jobId'] }),
    method('getLastError', 'read', 'Return the most recent stable error code and message, if any.'),
    method('schema', 'read', 'Return this machine-readable method contract.'),
  )
  return methods
}
