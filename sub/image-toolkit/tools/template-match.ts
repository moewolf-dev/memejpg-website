import { processTemplateMatchFiles } from '../browser/template-match-process'
import { downloadBlob, MAX_TOOLKIT_FILE_BYTES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/template-match'
import {
  DEFAULT_MATCH_CONFIG,
  MATCH_ALPHA_RULE,
  MATCH_MARKER_COLOR,
  MATCH_MARKER_THICKNESS,
  MATCH_MAX_THRESHOLD,
  MATCH_MIN_THRESHOLD,
  MATCH_NOTICE,
  MATCH_NCC_SEMANTICS,
  MATCH_TIE_BREAK_RULE,
  MATCH_ZERO_VARIANCE_RULE,
  MAX_MATCH_EDGE,
  MAX_MATCH_IMAGE_PIXELS,
  MAX_MATCH_OPERATIONS,
  MAX_MATCH_TEMPLATE_PIXELS,
  MAX_MATCH_WINDOWS,
  normalizeTemplateMatchConfig,
  type TemplateMatchConfig,
} from '../core/template-match'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'template-match',
  apiTool: 'template-match',
  prefix: 'match',
  apiPrefix: 'MATCH',
  picker: { mode: 'append', maxFiles: 2 },
  exactTwo: true,
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_MATCH_CONFIG }),
  normalizeConfig: (input, base) => normalizeTemplateMatchConfig(input, base as TemplateMatchConfig),
  processFile: (entry, config, usedNames, context) =>
    processTemplateMatchFiles([entry.file], config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  processEntries: (entries, config, usedNames, context) =>
    processTemplateMatchFiles(
      entries.map((entry) => entry.file),
      config,
      { id: entries[0]?.id ?? 'match', usedNames, isCancelled: context.isCancelled },
    ).then((result) => [result]),
  minFiles: 2,
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'template-match',
    input: {
      formats: TOOLKIT_FORMATS,
      maxFiles: 2,
      order: ['image', 'template'],
      maxFileBytes: MAX_TOOLKIT_FILE_BYTES,
      maxImagePixels: MAX_MATCH_IMAGE_PIXELS,
      maxTemplatePixels: MAX_MATCH_TEMPLATE_PIXELS,
      maxEdge: MAX_MATCH_EDGE,
      maxPixels: MAX_MATCH_IMAGE_PIXELS,
    },
    output: { formats: ['image/png', 'application/json'], maxEdge: MAX_MATCH_EDGE, maxPixels: MAX_MATCH_IMAGE_PIXELS },
    method: 'same-scale-grayscale-ncc',
    luma: 'round(Rec.709 R,G,B)',
    alphaRule: MATCH_ALPHA_RULE,
    zeroVarianceRule: MATCH_ZERO_VARIANCE_RULE,
    tieBreakRule: MATCH_TIE_BREAK_RULE,
    thresholdRange: [MATCH_MIN_THRESHOLD, MATCH_MAX_THRESHOLD],
    defaults: DEFAULT_MATCH_CONFIG,
    limits: {
      maxEdge: MAX_MATCH_EDGE,
      maxImagePixels: MAX_MATCH_IMAGE_PIXELS,
      maxTemplatePixels: MAX_MATCH_TEMPLATE_PIXELS,
      maxWindows: MAX_MATCH_WINDOWS,
      maxOperations: MAX_MATCH_OPERATIONS,
    },
    marker: { color: MATCH_MARKER_COLOR, thickness: MATCH_MARKER_THICKNESS, placement: 'opaque red inside box border' },
    semantics: MATCH_NCC_SEMANTICS,
    notice: MATCH_NOTICE,
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.match
      if (!report) return `${result.width}×${result.height} px`
      const threshold = report.config.threshold
      if (!report.best) return t('match.noMatch', { threshold })
      const best = report.best
      const params = {
        x: best.x,
        y: best.y,
        w: best.width,
        h: best.height,
        score: Number(best.score.toFixed(4)),
        threshold,
      }
      return report.matched ? t('match.summary', params) : t('match.below', params)
    },
  },
  actions: (ctx) => [
    {
      testId: 'match-download',
      label: ctx.t('nav.download'),
      visible: Boolean(ctx.selectedResult),
      onClick: () => {
        if (ctx.selectedResult) ctx.downloadResult(ctx.selectedResult)
      },
    },
    {
      testId: 'match-download-json',
      label: ctx.t('sizeReport.exportJson'),
      visible: Boolean(ctx.selectedResult),
      onClick: () => {
        const result = ctx.selectedResult
        if (result?.reportBlob && result.reportName) downloadBlob(result.reportBlob, result.reportName)
      },
    },
  ],
}
