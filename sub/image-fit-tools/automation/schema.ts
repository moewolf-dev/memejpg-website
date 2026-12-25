import { MAX_FILES, MAX_EDGE, MAX_PIXELS } from '../core/limits'

export const IMAGE_FIT_API_VERSION = '1.0'

export const IMAGE_FIT_METHODS = [
  {
    name: 'capabilities',
    kind: 'read',
    summary: 'List presets, input formats, output formats and limits for this tool.',
    input: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'getConfig',
    kind: 'read',
    summary: 'Read the current output configuration.',
    input: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'configure',
    kind: 'write',
    summary: 'Partially update output settings. Illegal values are corrected and warnings returned.',
    input: {
      type: 'object',
      properties: {
        presetId: { type: 'string' },
        width: { type: 'integer' },
        height: { type: 'integer' },
        format: { enum: ['image/png', 'image/jpeg'] },
        quality: { type: 'number', minimum: 0.5, maximum: 1 },
        fit: { enum: ['cover', 'contain'] },
        background: { type: 'string' },
        transparent: { type: 'boolean' },
        dpi: { type: 'integer', minimum: 72, maximum: 1200 },
      },
    },
  },
  {
    name: 'listFiles',
    kind: 'read',
    summary: 'List photos already authorised by the user. Local paths are never exposed.',
    input: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'process',
    kind: 'write',
    summary: 'Start processing the selected photos with the current configuration (or a config patch).',
    input: {
      type: 'object',
      properties: {
        config: {
          type: 'object',
          description: 'Optional partial configuration applied before processing.',
        },
      },
    },
  },
  {
    name: 'getJob',
    kind: 'read',
    summary: 'Read status, progress and result metadata for a process job.',
    input: {
      type: 'object',
      properties: { jobId: { type: 'string' } },
      required: ['jobId'],
    },
  },
  {
    name: 'cancel',
    kind: 'write',
    summary: 'Ask a running job to stop after its current photo.',
    input: {
      type: 'object',
      properties: { jobId: { type: 'string' } },
      required: ['jobId'],
    },
  },
  {
    name: 'getLastError',
    kind: 'read',
    summary: 'Return the most recent stable error code and message, if any.',
    input: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'schema',
    kind: 'read',
    summary: 'Return this machine-readable method contract.',
    input: { type: 'object', properties: {}, additionalProperties: false },
  },
] as const

export const imageFitLimits = {
  maxFiles: MAX_FILES,
  maxEdge: MAX_EDGE,
  maxPixels: MAX_PIXELS,
} as const
