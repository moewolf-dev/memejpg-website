import { processDefringeFile } from '../browser/defringe-process'
import { MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_PIXELS } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/defringe'
import {
  DEFAULT_DEFRINGE_CONFIG,
  DEFRINGE_SEMANTICS,
  MAX_DEFRINGE_EDGE,
  MAX_DEFRINGE_OPERATIONS,
  MAX_DEFRINGE_PIXELS,
  MAX_DEFRINGE_RADIUS,
  MIN_DEFRINGE_RADIUS,
  normalizeDefringeConfig,
  type DefringeConfig,
} from '../core/defringe'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'defringe',
  apiTool: 'defringe',
  prefix: 'defringe',
  apiPrefix: 'DEFRINGE',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_DEFRINGE_CONFIG }),
  normalizeConfig: (input, base) => normalizeDefringeConfig(input, base as DefringeConfig),
  processFile: (entry, config, usedNames, context) =>
    processDefringeFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'defringe',
    input: { formats: TOOLKIT_FORMATS, maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES, maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
    output: { formats: ['image/png'], maxPixels: MAX_DEFRINGE_PIXELS, maxEdge: MAX_DEFRINGE_EDGE, maxOperations: MAX_DEFRINGE_OPERATIONS },
    radiusRange: [MIN_DEFRINGE_RADIUS, MAX_DEFRINGE_RADIUS],
    defaults: DEFAULT_DEFRINGE_CONFIG,
    trustedNeighbors: 'alpha=255 only in clipped square Chebyshev window; mean of unassociated RGB then round',
    alpha: 'unchanged for alpha>0; alpha=0 clears hidden RGB to (0,0,0,0)',
    semantics: DEFRINGE_SEMANTICS,
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.defringe
      if (!report) return `${result.width}×${result.height} px`
      return t('defringe.summary', {
        width: report.width,
        height: report.height,
        radius: report.radius,
        resolved: report.resolvedPixels,
        unresolved: report.unresolvedPixels,
        modified: report.modifiedPixels,
      })
    },
  },
}
