import { MAX_MEDIAN_EDGE, MAX_MEDIAN_PIXELS, MEDIAN_ALPHA_SEMANTICS } from '../core/median-denoise'
import { processMedianDenoiseFile } from '../browser/median-denoise-process'
import { configureSchema } from '../automation/schemas/median-denoise'
import { normalizeEmptyConfig, toolkitApi } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'median-denoise',
  apiTool: 'median-denoise',
  prefix: 'median',
  apiPrefix: 'MEDIAN',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({}),
  normalizeConfig: (input) => normalizeEmptyConfig(input),
  processFile: (entry, config, usedNames, context) => processMedianDenoiseFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => toolkitApi('median-denoise', 1, ['image/png'], { mode: '3x3', radius: 1, edge: 'clamp-replicate', alphaSemantics: MEDIAN_ALPHA_SEMANTICS, maxOperations: 18_000_000 }, { maxPixels: MAX_MEDIAN_PIXELS, maxEdge: MAX_MEDIAN_EDGE }),
  result: { summary: ({ result }) => `3×3 · ${result.modifiedPixels} px` },
}
