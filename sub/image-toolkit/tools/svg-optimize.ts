import { isSvgFile } from '../browser/svg-rasterize-process'
import { processSvgOptimizeFile } from '../browser/svg-optimize-process'
import { configureSchema } from '../automation/schemas/svg-optimize'
import {
  DEFAULT_SVG_OPTIMIZE_CONFIG,
  MAX_SVG_OPT_INPUT_BYTES,
  MAX_SVG_OPT_OUTPUT_BYTES,
  MAX_SVG_OPT_PRECISION,
  MIN_SVG_OPT_PRECISION,
  SVG_OPTIMIZE_SEMANTICS,
  normalizeSvgOptimizeConfig,
  type SvgOptimizeConfig,
} from '../core/svg-optimize'
import { MAX_SVG_NODES, MAX_SVG_PATH_COMMANDS, MAX_SVG_PATH_COORDS } from '../core/svg-static'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'svg-optimize',
  apiTool: 'svg-optimize',
  prefix: 'svgopt',
  apiPrefix: 'SVGOPT',
  picker: { mode: 'single', accept: 'image/svg+xml,.svg', validate: isSvgFile },
  preview: true,
  configureSchema,
  initialConfig: () => ({ precision: DEFAULT_SVG_OPTIMIZE_CONFIG.precision }),
  normalizeConfig: (input, base) => normalizeSvgOptimizeConfig(input, base as SvgOptimizeConfig),
  processFile: (entry, config, usedNames, context) =>
    processSvgOptimizeFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'svg-optimize',
    input: {
      formats: ['SVG'],
      syntax: 'strict static subset: svg/g/path/rect/circle/ellipse/line/polyline/polygon',
      maxFiles: 1,
      maxFileBytes: MAX_SVG_OPT_INPUT_BYTES,
      maxNodes: MAX_SVG_NODES,
      maxPathCommands: MAX_SVG_PATH_COMMANDS,
      maxPathCoords: MAX_SVG_PATH_COORDS,
    },
    output: {
      formats: ['image/svg+xml'],
      mime: 'image/svg+xml',
      maxOutputBytes: MAX_SVG_OPT_OUTPUT_BYTES,
      safeCanonicalWhitelist: true,
    },
    defaults: { ...DEFAULT_SVG_OPTIMIZE_CONFIG },
    ranges: {
      precision: [MIN_SVG_OPT_PRECISION, MAX_SVG_OPT_PRECISION],
    },
    worker: 'restricted cancellable module worker (terminated on success/error/cancel/timeout)',
    semantics: SVG_OPTIMIZE_SEMANTICS,
    notice: 'Structurally optimizes and cleans a strictly validated static SVG subset, removes metadata/comments/default attributes/empty groups, emits canonical safe SVG and verifies idempotence plus render equivalence.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.svgOptimize
      if (!report) return `${result.width}×${result.height} px`
      return t('sopt.summary', {
        before: report.inputBytes,
        after: report.outputBytes,
        saved: report.savedBytes,
        reduction: report.reductionPercent,
      })
    },
    extras: [
      {
        tag: 'p',
        testId: 'svgopt-details',
        className: 'tk-muted',
        text: ({ result, t }) => {
          const report = result.svgOptimize
          if (!report) return ''
          return t('sopt.status', {
            shapes: report.shapes,
            attrs: report.attributesRemoved,
            groups: report.groupsRemoved,
            idempotent: String(report.idempotent),
            equivalent: String(report.renderEquivalent),
          })
        },
        visible: ({ result }) => Boolean(result.svgOptimize),
      },
    ],
  },
}
