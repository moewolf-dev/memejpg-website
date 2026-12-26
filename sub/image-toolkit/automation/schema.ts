import { MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_FILES, MAX_TOOLKIT_PIXELS } from '../browser/image-io'

export const TOOLKIT_API_VERSION = '1.0'

export type ToolkitApiTool =
  | 'exif-cleaner'
  | 'trim-image-borders'
  | 'image-diff'
  | 'image-size-report'
  | 'nine-grid-slice'
  | 'colorblind-sim'
export type ToolkitApiPrefix = 'EXIF' | 'TRIM' | 'DIFF' | 'SIZE' | 'SLICE' | 'COLOR'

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
  if (tool === 'exif-cleaner') {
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
