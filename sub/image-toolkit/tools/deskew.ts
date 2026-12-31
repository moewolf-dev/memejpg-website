import { processDeskewFile } from '../browser/deskew-process'
import { MAX_TOOLKIT_FILE_BYTES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/deskew'
import {
  DEFAULT_DESKEW_CONFIG,
  DESKEW_AUTO_ANGLE_LIMIT,
  DESKEW_MIN_CONFIDENCE,
  DESKEW_SEMANTICS,
  MAX_DESKEW_ANGLE,
  MAX_DESKEW_EDGE,
  MAX_DESKEW_OPERATIONS,
  MAX_DESKEW_PIXELS,
  normalizeDeskewConfig,
  type DeskewConfig,
} from '../core/deskew'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'deskew',
  apiTool: 'deskew',
  prefix: 'deskew',
  apiPrefix: 'DESKEW',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_DESKEW_CONFIG }),
  normalizeConfig: (input, base) => normalizeDeskewConfig(input, base as DeskewConfig),
  processFile: (entry, config, usedNames, context) =>
    processDeskewFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'deskew',
    input: {
      formats: TOOLKIT_FORMATS,
      maxFiles: 1,
      maxFileBytes: MAX_TOOLKIT_FILE_BYTES,
      maxPixels: MAX_DESKEW_PIXELS,
      maxEdge: MAX_DESKEW_EDGE,
    },
    output: {
      formats: ['image/png'],
      maxPixels: MAX_DESKEW_PIXELS,
      maxEdge: MAX_DESKEW_EDGE,
      maxOperations: MAX_DESKEW_OPERATIONS,
    },
    defaults: { ...DEFAULT_DESKEW_CONFIG },
    autoAngleRange: [-DESKEW_AUTO_ANGLE_LIMIT, DESKEW_AUTO_ANGLE_LIMIT],
    manualAngleRange: [-MAX_DESKEW_ANGLE, MAX_DESKEW_ANGLE],
    minConfidence: DESKEW_MIN_CONFIDENCE,
    directionSemantics: 'positive skewAngle = text baselines slope downward to right (clockwise); correction rotates by -skewAngle',
    lowConfidenceFallback: 'set auto=false and provide manual angle',
    interpolation: 'bilinear over opaque background; source alpha flattened over background',
    semantics: DESKEW_SEMANTICS,
    notice: 'Auto projection-profile text-line skew estimate with explicit direction and confidence; fails DESKEW-1005 on blank/low-confidence pages for manual angle fallback; expanded-canvas affine correction, not perspective or arbitrary rotate UI.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.deskew
      if (!report) return `${result.width}×${result.height} px`
      const direction = report.skewDirection === 'clockwise'
        ? t('deskew.clockwise')
        : report.skewDirection === 'counter-clockwise'
          ? t('deskew.counterClockwise')
          : t('deskew.none')
      return t('deskew.summary', {
        angle: report.skewAngle.toFixed(2),
        direction,
        confidence: Math.round(report.confidence * 100),
      })
    },
  },
}
