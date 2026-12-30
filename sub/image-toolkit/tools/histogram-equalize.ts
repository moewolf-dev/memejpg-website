import { HISTOGRAM_EQUALIZE_SEMANTICS } from '../core/histogram-equalize'
import { processHistogramEqualizeFile } from '../browser/histogram-equalize-process'
import { configureSchema } from '../automation/schemas/histogram-equalize'
import { normalizeEmptyConfig, toolkitApi } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'histogram-equalize',
  apiTool: 'histogram-equalize',
  prefix: 'histeq',
  apiPrefix: 'HISTEQ',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({}),
  normalizeConfig: (input) => normalizeEmptyConfig(input),
  processFile: (entry, config, usedNames, context) => processHistogramEqualizeFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => toolkitApi('histogram-equalize', 1, ['image/png'], { grayscale: 'rounded-rec709-luma', semantics: HISTOGRAM_EQUALIZE_SEMANTICS, maxOperations: 33_554_432 }),
}
