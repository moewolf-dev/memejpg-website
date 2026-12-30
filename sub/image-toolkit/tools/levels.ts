import { processLevelsFile } from '../browser/levels-process'
import { MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_PIXELS } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/levels'
import {
  DEFAULT_LEVELS_CONFIG,
  LEVELS_GAMMA_MAX,
  LEVELS_GAMMA_MIN,
  LEVELS_SEMANTICS,
  MAX_LEVELS_EDGE,
  MAX_LEVELS_OPERATIONS,
  MAX_LEVELS_PIXELS,
  normalizeLevelsConfig,
  type LevelsConfig,
} from '../core/levels'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'levels',
  apiTool: 'levels',
  prefix: 'levels',
  apiPrefix: 'LEVELS',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_LEVELS_CONFIG }),
  normalizeConfig: (input, base) => normalizeLevelsConfig(input, base as LevelsConfig),
  processFile: (entry, config, usedNames, context) =>
    processLevelsFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'levels',
    input: { formats: TOOLKIT_FORMATS, maxFiles: 1, maxFileBytes: MAX_TOOLKIT_FILE_BYTES, maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
    output: { formats: ['image/png'], maxPixels: MAX_LEVELS_PIXELS, maxEdge: MAX_LEVELS_EDGE, maxOperations: MAX_LEVELS_OPERATIONS },
    channels: ['r', 'g', 'b'],
    inputPointsRange: [0, 255],
    outputPointsRange: [0, 255],
    gammaRange: [LEVELS_GAMMA_MIN, LEVELS_GAMMA_MAX],
    defaults: DEFAULT_LEVELS_CONFIG,
    alpha: 'preserved; alpha=0 clears hidden RGB to (0,0,0,0)',
    histogram: 'full decoded input RGB and rounded Rec.709 luma, alpha=0 excluded',
    semantics: LEVELS_SEMANTICS,
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.levelsReport
      if (!report) return `${result.width}×${result.height} px`
      return t('levels.summary', {
        width: report.width,
        height: report.height,
        inMin: report.config.inputMin,
        inMax: report.config.inputMax,
        gamma: report.config.gamma,
        outMin: report.config.outputMin,
        outMax: report.config.outputMax,
        modified: report.modifiedPixels,
      })
    },
  },
}
