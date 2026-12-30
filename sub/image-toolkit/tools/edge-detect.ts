import { processEdgeDetectFile } from '../browser/edge-detect-process'
import { MAX_TOOLKIT_FILE_BYTES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/edge-detect'
import {
  DEFAULT_EDGE_CONFIG,
  EDGE_GAUSSIAN_KERNEL,
  EDGE_SEMANTICS,
  MAX_EDGE_EDGE,
  MAX_EDGE_OPERATIONS,
  MAX_EDGE_PIXELS,
  normalizeEdgeConfig,
  type EdgeConfig,
} from '../core/edge-detect'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'edge-detect',
  apiTool: 'edge-detect',
  prefix: 'edge',
  apiPrefix: 'EDGE',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_EDGE_CONFIG }),
  normalizeConfig: (input, base) => normalizeEdgeConfig(input, base as EdgeConfig),
  processFile: (entry, config, usedNames, context) =>
    processEdgeDetectFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'edge-detect',
    input: { formats: TOOLKIT_FORMATS, maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES, maxPixels: MAX_EDGE_PIXELS, maxEdge: MAX_EDGE_EDGE },
    output: { formats: ['image/png'], maxPixels: MAX_EDGE_PIXELS, maxEdge: MAX_EDGE_EDGE, maxOperations: MAX_EDGE_OPERATIONS },
    method: 'canny-like-8bit',
    defaults: DEFAULT_EDGE_CONFIG,
    thresholdRange: [0, 255],
    gaussianKernel: EDGE_GAUSSIAN_KERNEL,
    semantics: EDGE_SEMANTICS,
    notice: 'Real Canny-style edge map (grayscale -> Gaussian -> Sobel -> NMS -> double threshold -> 8-connected hysteresis); not emboss, sharpen or relief; output is an opaque 0/255 PNG.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.edge
      if (!report) return `${result.width}×${result.height} px`
      return t('edge.summary', {
        width: report.width,
        height: report.height,
        low: report.config.lowThreshold,
        high: report.config.highThreshold,
        edges: report.edgePixels,
      })
    },
  },
}
