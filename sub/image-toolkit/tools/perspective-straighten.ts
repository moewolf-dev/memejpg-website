import { processPerspectiveStraightenFile } from '../browser/perspective-straighten-process'
import { MAX_TOOLKIT_FILE_BYTES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/perspective-straighten'
import {
  DEFAULT_STRAIGHTEN_CONFIG,
  MAX_STRAIGHTEN_EDGE,
  MAX_STRAIGHTEN_OPERATIONS,
  MAX_STRAIGHTEN_PIXELS,
  STRAIGHTEN_SEMANTICS,
  normalizeStraightenConfig,
  type StraightenConfig,
} from '../core/perspective-straighten'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'perspective-straighten',
  apiTool: 'perspective-straighten',
  prefix: 'straighten',
  apiPrefix: 'STRAIGHTEN',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_STRAIGHTEN_CONFIG, corners: null }),
  normalizeConfig: (input, base) => normalizeStraightenConfig(input, base as StraightenConfig),
  processFile: (entry, config, usedNames, context) =>
    processPerspectiveStraightenFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'perspective-straighten',
    input: {
      formats: TOOLKIT_FORMATS,
      maxFiles: 1,
      maxFileBytes: MAX_TOOLKIT_FILE_BYTES,
      maxPixels: MAX_STRAIGHTEN_PIXELS,
      maxEdge: MAX_STRAIGHTEN_EDGE,
    },
    output: {
      formats: ['image/png'],
      maxPixels: MAX_STRAIGHTEN_PIXELS,
      maxEdge: MAX_STRAIGHTEN_EDGE,
      maxOperations: MAX_STRAIGHTEN_OPERATIONS,
    },
    defaults: { ...DEFAULT_STRAIGHTEN_CONFIG, corners: null },
    cornersOrder: ['top-left', 'top-right', 'bottom-right', 'bottom-left'],
    cornersNormalized: [0, 1],
    clockwise: true,
    convex: true,
    rejectsSelfIntersection: true,
    rejectsDegenerate: true,
    autoDetect: true,
    outputSize: 'explicit integer 1..4096, or 0 to derive from opposite corner edge lengths',
    interpolation: 'bilinear at pixel centers with premultiplied alpha and edge clamping',
    semantics: STRAIGHTEN_SEMANTICS,
    notice: 'Auto border detection with four draggable corners fallback; true inverse homography; rejects degenerate, self-intersecting or non-convex quads; exports opaque or alpha PNG.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.straighten
      if (!report) return `${result.width}×${result.height} px`
      return t('straighten.summary', {
        sourceWidth: report.sourceWidth,
        sourceHeight: report.sourceHeight,
        width: report.width,
        height: report.height,
        mode: t(report.autoDetected ? 'straighten.auto' : 'straighten.manual'),
      })
    },
  },
}
