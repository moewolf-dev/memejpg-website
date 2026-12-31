import { processAdaptiveThresholdFile } from '../browser/adaptive-threshold-process'
import { MAX_TOOLKIT_FILE_BYTES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/adaptive-threshold'
import {
  ADAPTIVE_SEMANTICS,
  DEFAULT_ADAPTIVE_CONFIG,
  MAX_ADAPTIVE_BLOCK,
  MAX_ADAPTIVE_EDGE,
  MAX_ADAPTIVE_OFFSET,
  MAX_ADAPTIVE_OPERATIONS,
  MAX_ADAPTIVE_PIXELS,
  MIN_ADAPTIVE_BLOCK,
  MIN_ADAPTIVE_OFFSET,
  normalizeAdaptiveThresholdConfig,
  type AdaptiveThresholdConfig,
} from '../core/adaptive-threshold'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'adaptive-threshold',
  apiTool: 'adaptive-threshold',
  prefix: 'adaptive',
  apiPrefix: 'ADAPTIVE',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_ADAPTIVE_CONFIG }),
  normalizeConfig: (input, base) => normalizeAdaptiveThresholdConfig(input, base as AdaptiveThresholdConfig),
  processFile: (entry, config, usedNames, context) =>
    processAdaptiveThresholdFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'adaptive-threshold',
    input: {
      formats: TOOLKIT_FORMATS,
      maxFiles: 1,
      maxFileBytes: MAX_TOOLKIT_FILE_BYTES,
      maxPixels: MAX_ADAPTIVE_PIXELS,
      maxEdge: MAX_ADAPTIVE_EDGE,
    },
    output: {
      formats: ['image/png'],
      maxPixels: MAX_ADAPTIVE_PIXELS,
      maxEdge: MAX_ADAPTIVE_EDGE,
      maxOperations: MAX_ADAPTIVE_OPERATIONS,
    },
    defaults: { ...DEFAULT_ADAPTIVE_CONFIG },
    blockSizeRange: [MIN_ADAPTIVE_BLOCK, MAX_ADAPTIVE_BLOCK],
    oddBlockSize: true,
    offsetRange: [MIN_ADAPTIVE_OFFSET, MAX_ADAPTIVE_OFFSET],
    sigmaRule: 'sigma=0.3*((blockSize-1)*0.5-1)+0.8',
    boundary: 'replicate-border separable Gaussian local mean',
    thresholdRule: 'threshold=localMean-offset; gray>threshold ? 255 : 0',
    transparency: 'source composited over opaque white; alpha=0 becomes white without reading hidden RGB; output opaque black/white PNG',
    otsuComparison: 'reports global Otsu threshold and differing pixel count',
    semantics: ADAPTIVE_SEMANTICS,
    notice: 'Gaussian-weighted local adaptive threshold for uneven scan illumination; odd blockSize and offset validated; differs from global Otsu; transparent source becomes opaque white background.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.adaptive
      if (!report) return `${result.width}×${result.height} px`
      return t('adaptive.summary', {
        block: report.blockSize,
        offset: report.offset,
        width: report.width,
        height: report.height,
      })
    },
    extras: [
      {
        tag: 'p',
        testId: 'adaptive-otsu',
        className: 'tk-muted',
        text: ({ result, t }) => {
          const report = result.adaptive
          if (!report) return ''
          return t('adaptive.otsu', { otsu: report.otsuThreshold, diff: report.differenceFromOtsuPixels })
        },
        visible: ({ result }) => Boolean(result.adaptive),
      },
    ],
  },
}
