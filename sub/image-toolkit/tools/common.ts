import { MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_PIXELS } from '../browser/image-io'
import type { ToolkitApiTool } from '../automation/schema-core'
import type { B14Config } from './types'

export const TOOLKIT_FORMATS = ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP']

export function toolkitApi(
  tool: ToolkitApiTool,
  maxFiles = 1,
  outputFormats = ['image/png'],
  extra: Record<string, unknown> = {},
  out: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    apiVersion: '1.0',
    tool,
    input: { formats: TOOLKIT_FORMATS, maxFiles, maxFileBytes: MAX_TOOLKIT_FILE_BYTES },
    output: { formats: outputFormats, maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE, ...out },
    ...extra,
  }
}

export function normalizeEmptyConfig(input: unknown): { config: B14Config; warnings: Array<{ field: string; reason: string }> } {
  const warnings: Array<{ field: string; reason: string }> = []
  if (input !== undefined && input !== null && (typeof input !== 'object' || Array.isArray(input))) {
    warnings.push({ field: 'config', reason: 'expected-object' })
  }
  return { config: {}, warnings }
}
