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
export type ToolkitApiPrefix = 'EXIF' | 'TRIM' | 'DIFF' | 'SIZE' | 'SLICE' | 'COLOR' | 'MOSAIC' | 'PALETTE' | 'BLUR' | 'ICC' | 'REPLACE' | 'FRAMES' | 'THUMB' | 'HIST' | 'WATERMARK' | 'META' | 'USM' | 'CHROMA' | 'RENAME' | 'LONGSLICE' | 'RGB' | 'MAGIC' | 'FLATTEN' | 'PIXEL' | 'CROP' | 'THRESH' | 'CONTRAST' | 'COPYRIGHT' | 'FLIP' | 'NORMAL' | 'BORDER' | 'DUOTONE' | 'ALPHA' | 'CORRECT' | 'PWA' | 'BLANK' | 'BLEND' | 'SPRITE' | 'FOCUS' | 'PACK' | 'EXPOSE' | 'SCALE' | 'MERGE' | 'ROTATE'

export interface ToolkitMethodDescriptor {
  name: string
  kind: 'read' | 'write'
  summary: string
  input: Record<string, unknown>
}

const emptyInput = { type: 'object', properties: {}, additionalProperties: false }

const configureSchema: Record<ToolkitApiTool, Record<string, unknown>> = {
  'exif-cleaner': {
    type: 'object',
    properties: {
      mode: { enum: ['gps', 'all'] },
      fixOrientation: { type: 'boolean' },
      keepColorProfile: { type: 'boolean' },
    },
    additionalProperties: false,
  },
  'trim-image-borders': {
    type: 'object',
    properties: {
      mode: { enum: ['transparent', 'color'] },
      tolerance: { type: 'integer', minimum: 0, maximum: 255 },
      format: { enum: ['auto', 'png', 'jpeg'] },
    },
    additionalProperties: false,
  },
  'image-diff': {
    type: 'object',
    properties: {
      threshold: { type: 'number', minimum: 0, maximum: 1 },
      diffColor: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
      mismatch: { enum: ['reject', 'pad'] },
    },
    additionalProperties: false,
  },
  'image-size-report': { type: 'object', properties: {}, additionalProperties: false },
  'nine-grid-slice': {
    type: 'object',
    properties: {
      fit: { enum: ['cover', 'contain'] },
      format: { enum: ['png', 'jpeg'] },
    },
    additionalProperties: false,
  },
  'colorblind-sim': {
    type: 'object',
    properties: {
      type: { enum: ['protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia'] },
      anomalize: { type: 'boolean' },
    },
    additionalProperties: false,
  },
  'region-mosaic': {
    type: 'object',
    properties: {
      mode: { enum: ['solid', 'pixelate', 'blur'] },
      color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
      strength: { type: 'integer', minimum: 2, maximum: 64 },
      regions: {
        type: 'array',
        maxItems: 20,
        items: {
          type: 'object',
          properties: {
            x: { type: 'integer', minimum: 0 },
            y: { type: 'integer', minimum: 0 },
            width: { type: 'integer', minimum: 1 },
            height: { type: 'integer', minimum: 1 },
          },
          required: ['x', 'y', 'width', 'height'],
        },
      },
    },
    additionalProperties: false,
  },
  'palette-css': {
    type: 'object',
    properties: { count: { type: 'integer', minimum: 2, maximum: 10 } },
    additionalProperties: false,
  },
  blurhash: {
    type: 'object',
    properties: {
      componentX: { type: 'integer', minimum: 1, maximum: 9 },
      componentY: { type: 'integer', minimum: 1, maximum: 9 },
    },
    additionalProperties: false,
  },
  'icc-viewer': { type: 'object', properties: {}, additionalProperties: false },
  'color-replace': {
    type: 'object',
    properties: {
      target: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
      replacement: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
      tolerance: { type: 'integer', minimum: 0, maximum: 100 },
    },
    additionalProperties: false,
  },
  'animation-frames': { type: 'object', properties: {}, additionalProperties: false },
  'extract-thumbnail': { type: 'object', properties: {}, additionalProperties: false },
  'histogram-view': { type: 'object', properties: {}, additionalProperties: false },
  watermark: {
    type: 'object',
    properties: {
      type: { enum: ['text', 'image'] },
      text: { type: 'string', maxLength: 200 },
      fontSize: { type: 'integer', minimum: 8, maximum: 200 },
      color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
      opacity: { type: 'integer', minimum: 0, maximum: 100 },
      rotation: { type: 'integer', minimum: -180, maximum: 180 },
      position: { enum: ['top-left', 'top-right', 'bottom-left', 'bottom-right', 'center'] },
      tile: { type: 'boolean' },
      scale: { type: 'integer', minimum: 5, maximum: 200 },
    },
    additionalProperties: false,
  },
  'metadata-compare': {
    type: 'object',
    properties: { revealSensitive: { type: 'boolean' } },
    additionalProperties: false,
  },
  'unsharp-mask': {
    type: 'object',
    properties: {
      radius: { type: 'integer', minimum: 1, maximum: 12 },
      amount: { type: 'integer', minimum: 0, maximum: 300 },
      threshold: { type: 'integer', minimum: 0, maximum: 255 },
    },
    additionalProperties: false,
  },
  'chroma-key': {
    type: 'object',
    properties: {
      keyColor: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
      tolerance: { type: 'integer', minimum: 0, maximum: 100 },
      edgeMode: { enum: ['hard', 'soft', 'despill'] },
      softness: { type: 'integer', minimum: 0, maximum: 100 },
    },
    additionalProperties: false,
  },
  'exif-rename': {
    type: 'object',
    properties: {
      prefix: { type: 'string', maxLength: 32 },
      includeOriginalName: { type: 'boolean' },
    },
    additionalProperties: false,
  },
  'long-image-slice': {
    type: 'object',
    properties: {
      height: { type: 'integer', minimum: 64, maximum: 4096 },
      format: { enum: ['png', 'jpeg'] },
    },
    additionalProperties: false,
  },
  'rgb-split': { type: 'object', properties: {}, additionalProperties: false },
  'magic-format-detect': { type: 'object', properties: {}, additionalProperties: false },
  'flatten-background': {
    type: 'object',
    properties: {
      background: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
      format: { enum: ['png', 'jpeg'] },
    },
    additionalProperties: false,
  },
  'pixel-nearest': {
    type: 'object',
    properties: { factor: { type: 'integer', minimum: 2, maximum: 16 } },
    additionalProperties: false,
  },
  'circle-crop': {
    type: 'object',
    properties: {
      shape: { enum: ['circle', 'rounded'] },
      radius: { type: 'integer', minimum: 0, maximum: 50 },
      offsetX: { type: 'integer', minimum: 0, maximum: 100 },
      offsetY: { type: 'integer', minimum: 0, maximum: 100 },
    },
    additionalProperties: false,
  },
  threshold: {
    type: 'object',
    properties: {
      mode: { enum: ['manual', 'otsu'] },
      threshold: { type: 'integer', minimum: 0, maximum: 255 },
    },
    additionalProperties: false,
  },
  'color-picker-contrast': {
    type: 'object',
    properties: {
      backdrop: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
      text: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
      background: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
      active: { enum: ['text', 'background'] },
    },
    additionalProperties: false,
  },
  'exif-copyright': {
    type: 'object',
    properties: {
      artist: { type: 'string', maxLength: 256 },
      copyright: { type: 'string', maxLength: 256 },
    },
    additionalProperties: false,
  },
  'batch-flip': {
    type: 'object',
    properties: {
      horizontal: { type: 'boolean' },
      vertical: { type: 'boolean' },
    },
    additionalProperties: false,
  },
  'normal-map': {
    type: 'object',
    properties: {
      strength: { type: 'integer', minimum: 1, maximum: 20 },
      boundary: { enum: ['clamp', 'wrap'] },
      green: { enum: ['opengl', 'directx'] },
    },
    additionalProperties: false,
  },
  'add-border': {
    type: 'object',
    properties: {
      top: { type: 'integer', minimum: 0, maximum: 4096 },
      right: { type: 'integer', minimum: 0, maximum: 4096 },
      bottom: { type: 'integer', minimum: 0, maximum: 4096 },
      left: { type: 'integer', minimum: 0, maximum: 4096 },
      color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
      transparent: { type: 'boolean' },
    },
    additionalProperties: false,
  },
  duotone: {
    type: 'object',
    properties: {
      shadow: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
      highlight: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
    },
    additionalProperties: false,
  },
  'alpha-extract': { type: 'object', properties: {}, additionalProperties: false },
  'color-correct': {
    type: 'object',
    properties: { reference: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' } },
    additionalProperties: false,
  },
  'pwa-icons': {
    type: 'object',
    properties: {
      maskable: { type: 'boolean' },
      background: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
    },
    additionalProperties: false,
  },
  'blank-detect': {
    type: 'object',
    properties: { tolerance: { type: 'integer', minimum: 0, maximum: 64 } },
    additionalProperties: false,
  },
  'blend-modes': {
    type: 'object',
    properties: {
      mode: { enum: ['multiply', 'screen', 'overlay'] },
      align: { enum: ['center', 'top-left', 'bottom-right'] },
    },
    additionalProperties: false,
  },
  'sprite-split': {
    type: 'object',
    properties: {
      frames: {
        type: 'array',
        minItems: 1,
        maxItems: 128,
        items: {
          type: 'object',
          properties: {
            name: { type: 'string', maxLength: 60, pattern: '^[A-Za-z0-9][A-Za-z0-9._-]*$' },
            x: { type: 'integer', minimum: 0 },
            y: { type: 'integer', minimum: 0 },
            w: { type: 'integer', minimum: 1 },
            h: { type: 'integer', minimum: 1 },
          },
          required: ['name', 'x', 'y', 'w', 'h'],
          additionalProperties: false,
        },
      },
    },
    additionalProperties: false,
  },
  'blur-detect': {
    type: 'object',
    properties: { threshold: { type: 'integer', minimum: 0, maximum: 100000 } },
    additionalProperties: false,
  },
  'sprite-pack': {
    type: 'object',
    properties: {
      maxWidth: { type: 'integer', minimum: 4, maximum: 8192 },
      padding: { type: 'integer', minimum: 0, maximum: 16 },
    },
    additionalProperties: false,
  },
  'exposure-detect': {
    type: 'object',
    properties: {
      low: { type: 'integer', minimum: 0, maximum: 255 },
      high: { type: 'integer', minimum: 0, maximum: 255 },
    },
    additionalProperties: false,
  },
  'scale-measure': {
    type: 'object',
    properties: {
      reference: {
        type: 'object',
        properties: {
          x1: { type: 'number' },
          y1: { type: 'number' },
          x2: { type: 'number' },
          y2: { type: 'number' },
        },
        required: ['x1', 'y1', 'x2', 'y2'],
        additionalProperties: false,
      },
      unitLength: { type: 'number', exclusiveMinimum: 0, maximum: 1000000000 },
      unit: { type: 'string', pattern: '^[A-Za-z]{1,8}$' },
      segments: {
        type: 'array',
        maxItems: 20,
        items: {
          type: 'object',
          properties: {
            name: { type: 'string', maxLength: 64 },
            x1: { type: 'number' },
            y1: { type: 'number' },
            x2: { type: 'number' },
            y2: { type: 'number' },
          },
          required: ['x1', 'y1', 'x2', 'y2'],
          additionalProperties: false,
        },
      },
    },
    additionalProperties: false,
  },

  'percent-crop': {
    type: 'object',
    properties: {
      x: { type: 'number', minimum: 0, maximum: 100 },
      y: { type: 'number', minimum: 0, maximum: 100 },
      width: { type: 'number', exclusiveMinimum: 0, maximum: 100 },
      height: { type: 'number', exclusiveMinimum: 0, maximum: 100 },
    },
    additionalProperties: false,
  },
  'channel-merge': {
    type: 'object',
    properties: { alpha: { type: 'boolean' } },
    additionalProperties: false,
  },
  'rotate-expand': {
    type: 'object',
    properties: { angle: { type: 'number' } },
    additionalProperties: false,
  },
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
