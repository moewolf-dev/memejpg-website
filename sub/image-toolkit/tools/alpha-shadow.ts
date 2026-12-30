import { processAlphaShadowFile } from '../browser/alpha-shadow-process'
import { MAX_TOOLKIT_FILE_BYTES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/alpha-shadow'
import {
  DEFAULT_SHADOW_CONFIG,
  MAX_SHADOW_BLUR_RADIUS,
  MAX_SHADOW_OFFSET,
  MAX_SHADOW_OPERATIONS,
  MAX_SHADOW_OUTPUT_EDGE,
  MAX_SHADOW_OUTPUT_PIXELS,
  MAX_SHADOW_SOURCE_EDGE,
  MAX_SHADOW_SOURCE_PIXELS,
  SHADOW_SEMANTICS,
  normalizeShadowConfig,
  type ShadowConfig,
} from '../core/alpha-shadow'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'alpha-shadow',
  apiTool: 'alpha-shadow',
  prefix: 'shadow',
  apiPrefix: 'SHADOW',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_SHADOW_CONFIG }),
  normalizeConfig: (input, base) => normalizeShadowConfig(input, base as ShadowConfig),
  processFile: (entry, config, usedNames, context) =>
    processAlphaShadowFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'alpha-shadow',
    input: { formats: TOOLKIT_FORMATS, maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES, maxPixels: MAX_SHADOW_SOURCE_PIXELS, maxEdge: MAX_SHADOW_SOURCE_EDGE },
    output: { formats: ['image/png'], maxPixels: MAX_SHADOW_OUTPUT_PIXELS, maxEdge: MAX_SHADOW_OUTPUT_EDGE, maxOperations: MAX_SHADOW_OPERATIONS },
    ranges: {
      opacity: [0, 100],
      offsetX: [-MAX_SHADOW_OFFSET, MAX_SHADOW_OFFSET],
      offsetY: [-MAX_SHADOW_OFFSET, MAX_SHADOW_OFFSET],
      blurRadius: [0, MAX_SHADOW_BLUR_RADIUS],
    },
    defaults: DEFAULT_SHADOW_CONFIG,
    semantics: SHADOW_SEMANTICS,
    notice: 'Alpha-derived drop shadow padded by blur radius and signed offset overflow; original composited on top via source-over; alpha=0 never reads hidden RGB.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.shadowReport
      if (!report) return `${result.width}×${result.height} px`
      return t('shadow.summary', {
        width: report.width,
        height: report.height,
        offsetX: report.config.offsetX,
        offsetY: report.config.offsetY,
        blur: report.config.blurRadius,
        opacity: report.config.opacity,
      })
    },
  },
}
