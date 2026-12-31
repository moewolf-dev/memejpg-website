import { processOilPaintFile } from '../browser/oil-paint-process'
import { MAX_TOOLKIT_FILE_BYTES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/oil-paint'
import {
  DEFAULT_OIL_CONFIG,
  MAX_OIL_EDGE,
  MAX_OIL_INTENSITY,
  MAX_OIL_OPERATIONS,
  MAX_OIL_PIXELS,
  MAX_OIL_RADIUS,
  MIN_OIL_INTENSITY,
  normalizeOilConfig,
  OIL_SEMANTICS,
  type OilConfig,
} from '../core/oil-paint'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'oil-paint',
  apiTool: 'oil-paint',
  prefix: 'oil',
  apiPrefix: 'OIL',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_OIL_CONFIG }),
  normalizeConfig: (input, base) => normalizeOilConfig(input, base as OilConfig),
  processFile: (entry, config, usedNames, context) =>
    processOilPaintFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'oil-paint',
    input: {
      formats: TOOLKIT_FORMATS,
      maxFiles: 1,
      maxFileBytes: MAX_TOOLKIT_FILE_BYTES,
      maxPixels: MAX_OIL_PIXELS,
      maxEdge: MAX_OIL_EDGE,
    },
    output: {
      formats: ['image/png'],
      maxPixels: MAX_OIL_PIXELS,
      maxEdge: MAX_OIL_EDGE,
      maxOperations: MAX_OIL_OPERATIONS,
    },
    defaults: { ...DEFAULT_OIL_CONFIG },
    radiusRange: [1, MAX_OIL_RADIUS],
    intensityRange: [MIN_OIL_INTENSITY, MAX_OIL_INTENSITY],
    bucketRule: 'luma=round(Rec.709 R,G,B); bucket=min(intensity-1,floor(luma*intensity/256)); dominant count; ties lowest bucket; RGB=rounded mean; alpha preserved; alpha=0 excluded and hidden RGB never read',
    complexity: 'width*height*(2*radius+1)^2 <= 128,000,000',
    semantics: OIL_SEMANTICS,
    notice: 'Painterly oil filter using square-neighborhood luminance buckets and dominant-bucket color means; transparent pixels and out-of-bounds borders excluded; complexity capped; not posterize or median filtering.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.oilPaint
      if (!report) return `${result.width}×${result.height} px`
      return t('oilPaint.summary', {
        radius: report.radius,
        intensity: report.intensity,
        width: report.width,
        height: report.height,
      })
    },
  },
}
