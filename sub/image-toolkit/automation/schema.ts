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
export type ToolkitApiPrefix = 'EXIF' | 'TRIM' | 'DIFF' | 'SIZE' | 'SLICE' | 'COLOR' | 'MOSAIC' | 'PALETTE' | 'BLUR' | 'ICC' | 'REPLACE' | 'FRAMES' | 'THUMB' | 'HIST' | 'WATERMARK' | 'META' | 'USM' | 'CHROMA' | 'RENAME' | 'LONGSLICE' | 'RGB' | 'MAGIC' | 'FLATTEN' | 'PIXEL' | 'CROP' | 'THRESH' | 'CONTRAST' | 'COPYRIGHT' | 'FLIP' | 'NORMAL' | 'BORDER' | 'DUOTONE' | 'ALPHA' | 'CORRECT' | 'PWA' | 'BLANK' | 'BLEND' | 'SPRITE' | 'FOCUS' | 'PACK' | 'EXPOSE' | 'SCALE' | 'MERGE' | 'ROTATE' | 'MASK' | 'MEDIAN' | 'ALPHAMASK' | 'HISTEQ' | 'EMBOSS' | 'CC' | 'DITHER'

export interface ToolkitMethodDescriptor {
  name: string
  kind: 'read' | 'write'
  summary: string
  input: Record<string, unknown>
}

const emptyInput = { type: 'object', properties: {}, additionalProperties: false }

const bool = { type: 'boolean' }
const num = { type: 'number' }
const hex = { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' }
const int = (minimum: number, maximum: number) => ({ type: 'integer', minimum, maximum })
const intMin = (minimum: number) => ({ type: 'integer', minimum })
const en = (...values: string[]) => ({ enum: values })
const str = (maxLength: number, pattern?: string) => ({ type: 'string', maxLength, ...(pattern ? { pattern } : {}) })
const o = (properties: Record<string, unknown>, required?: string[], allowExtra = false) => ({
  type: 'object',
  properties,
  ...(required ? { required } : {}),
  ...(allowExtra ? {} : { additionalProperties: false }),
})

const configureSchema: Record<ToolkitApiTool, Record<string, unknown>> = {
  'exif-cleaner': o({ mode: en('gps', 'all'), fixOrientation: bool, keepColorProfile: bool }),
  'trim-image-borders': o({ mode: en('transparent', 'color'), tolerance: int(0, 255), format: en('auto', 'png', 'jpeg') }),
  'image-diff': o({ threshold: { type: 'number', minimum: 0, maximum: 1 }, diffColor: hex, mismatch: en('reject', 'pad') }),
  'image-size-report': emptyInput,
  'nine-grid-slice': o({ fit: en('cover', 'contain'), format: en('png', 'jpeg') }),
  'colorblind-sim': o({ type: en('protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia'), anomalize: bool }),
  'region-mosaic': o({
    mode: en('solid', 'pixelate', 'blur'),
    color: hex,
    strength: int(2, 64),
    regions: {
      type: 'array',
      maxItems: 20,
      items: o(
        { x: intMin(0), y: intMin(0), width: intMin(1), height: intMin(1) },
        ['x', 'y', 'width', 'height'],
        true,
      ),
    },
  }),
  'palette-css': o({ count: int(2, 10) }),
  blurhash: o({ componentX: int(1, 9), componentY: int(1, 9) }),
  'icc-viewer': emptyInput,
  'color-replace': o({ target: hex, replacement: hex, tolerance: int(0, 100) }),
  'animation-frames': emptyInput,
  'extract-thumbnail': emptyInput,
  'histogram-view': emptyInput,
  watermark: o({
    type: en('text', 'image'),
    text: { type: 'string', maxLength: 200 },
    fontSize: int(8, 200),
    color: hex,
    opacity: int(0, 100),
    rotation: int(-180, 180),
    position: en('top-left', 'top-right', 'bottom-left', 'bottom-right', 'center'),
    tile: bool,
    scale: int(5, 200),
  }),
  'metadata-compare': o({ revealSensitive: bool }),
  'unsharp-mask': o({ radius: int(1, 12), amount: int(0, 300), threshold: int(0, 255) }),
  'chroma-key': o({ keyColor: hex, tolerance: int(0, 100), edgeMode: en('hard', 'soft', 'despill'), softness: int(0, 100) }),
  'exif-rename': o({ prefix: { type: 'string', maxLength: 32 }, includeOriginalName: bool }),
  'long-image-slice': o({ height: int(64, 4096), format: en('png', 'jpeg') }),
  'rgb-split': emptyInput,
  'magic-format-detect': emptyInput,
  'flatten-background': o({ background: hex, format: en('png', 'jpeg') }),
  'pixel-nearest': o({ factor: int(2, 16) }),
  'circle-crop': o({ shape: en('circle', 'rounded'), radius: int(0, 50), offsetX: int(0, 100), offsetY: int(0, 100) }),
  threshold: o({ mode: en('manual', 'otsu'), threshold: int(0, 255) }),
  'color-picker-contrast': o({ backdrop: hex, text: hex, background: hex, active: en('text', 'background') }),
  'exif-copyright': o({ artist: { type: 'string', maxLength: 256 }, copyright: { type: 'string', maxLength: 256 } }),
  'batch-flip': o({ horizontal: bool, vertical: bool }),
  'normal-map': o({ strength: int(1, 20), boundary: en('clamp', 'wrap'), green: en('opengl', 'directx') }),
  'add-border': o({ top: int(0, 4096), right: int(0, 4096), bottom: int(0, 4096), left: int(0, 4096), color: hex, transparent: bool }),
  duotone: o({ shadow: hex, highlight: hex }),
  'alpha-extract': emptyInput,
  'color-correct': o({ reference: hex }),
  'pwa-icons': o({ maskable: bool, background: hex }),
  'blank-detect': o({ tolerance: int(0, 64) }),
  'blend-modes': o({ mode: en('multiply', 'screen', 'overlay'), align: en('center', 'top-left', 'bottom-right') }),
  'sprite-split': o({
    frames: {
      type: 'array',
      minItems: 1,
      maxItems: 128,
      items: o(
        {
          name: str(60, '^[A-Za-z0-9][A-Za-z0-9._-]*$'),
          x: intMin(0),
          y: intMin(0),
          w: intMin(1),
          h: intMin(1),
        },
        ['name', 'x', 'y', 'w', 'h'],
      ),
    },
  }),
  'blur-detect': o({ threshold: int(0, 100000) }),
  'sprite-pack': o({ maxWidth: int(4, 8192), padding: int(0, 16) }),
  'exposure-detect': o({ low: int(0, 255), high: int(0, 255) }),
  'scale-measure': o({
    reference: o(
      { x1: num, y1: num, x2: num, y2: num },
      ['x1', 'y1', 'x2', 'y2'],
    ),
    unitLength: { type: 'number', exclusiveMinimum: 0, maximum: 1000000000 },
    unit: { type: 'string', pattern: '^[A-Za-z]{1,8}$' },
    segments: {
      type: 'array',
      maxItems: 20,
      items: o(
        {
          name: { type: 'string', maxLength: 64 },
          x1: num,
          y1: num,
          x2: num,
          y2: num,
        },
        ['x1', 'y1', 'x2', 'y2'],
      ),
    },
  }),
  'percent-crop': o({
    x: { type: 'number', minimum: 0, maximum: 100 },
    y: { type: 'number', minimum: 0, maximum: 100 },
    width: { type: 'number', exclusiveMinimum: 0, maximum: 100 },
    height: { type: 'number', exclusiveMinimum: 0, maximum: 100 },
  }),
  'channel-merge': o({ alpha: bool }),
  'rotate-expand': o({ angle: num }),
  'mask-coverage': emptyInput,
  'median-denoise': emptyInput,
  'alpha-mask': emptyInput,
  'histogram-equalize': emptyInput,
  'emboss': emptyInput,
  'connected-components': o({ threshold: int(0, 255) }),
  dither: o({ mode: en('bayer', 'floyd-steinberg'), levels: { type: 'integer', enum: [2, 4, 8] } }),
}

export const toolkitLimits = {
  maxFiles: MAX_TOOLKIT_FILES,
  maxFileBytes: MAX_TOOLKIT_FILE_BYTES,
  maxPixels: MAX_TOOLKIT_PIXELS,
  maxEdge: MAX_TOOLKIT_EDGE,
} as const

export function toolkitMethods(tool: ToolkitApiTool): ToolkitMethodDescriptor[] {
  const methods: ToolkitMethodDescriptor[] = [
    {
      name: 'capabilities',
      kind: 'read',
      summary: 'List input formats, limits, current files and whether this tool can process now.',
      input: emptyInput,
    },
    {
      name: 'getConfig',
      kind: 'read',
      summary: 'Read a copy of the current tool configuration.',
      input: emptyInput,
    },
    {
      name: 'configure',
      kind: 'write',
      summary: 'Partially update configuration. Invalid values are ignored or clamped and warnings are returned.',
      input: { type: 'object', properties: configureSchema[tool], additionalProperties: false },
    },
    {
      name: 'listFiles',
      kind: 'read',
      summary: 'List files already authorised by the user. Local paths are never exposed.',
      input: emptyInput,
    },
  ]
  if (tool === 'exif-cleaner' || tool === 'color-picker-contrast') {
    methods.push({
      name: 'inspect',
      kind: 'read',
      summary: 'Return parsed metadata for the selected files (no paths, no image bytes).',
      input: emptyInput,
    })
  }
  methods.push(
    {
      name: 'process',
      kind: 'write',
      summary: 'Start processing the selected and authorised files with the current config or a config patch.',
      input: { type: 'object', properties: { config: { type: 'object', description: 'Optional partial configuration applied before processing.' } } },
    },
    {
      name: 'getJob',
      kind: 'read',
      summary: 'Read status, progress, failures and result metadata for a process job.',
      input: { type: 'object', properties: { jobId: { type: 'string' } }, required: ['jobId'] },
    },
    {
      name: 'cancel',
      kind: 'write',
      summary: 'Request cancellation of a running job at the next safe boundary.',
      input: { type: 'object', properties: { jobId: { type: 'string' } }, required: ['jobId'] },
    },
    {
      name: 'getLastError',
      kind: 'read',
      summary: 'Return the most recent stable error code and message, if any.',
      input: emptyInput,
    },
    {
      name: 'schema',
      kind: 'read',
      summary: 'Return this machine-readable method contract.',
      input: emptyInput,
    },
  )
  return methods
}
