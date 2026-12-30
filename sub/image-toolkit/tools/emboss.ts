import { EMBOSS_SEMANTICS } from '../core/emboss'
import { processEmbossFile } from '../browser/emboss-process'
import { configureSchema } from '../automation/schemas/emboss'
import { normalizeEmptyConfig, toolkitApi } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'emboss',
  apiTool: 'emboss',
  prefix: 'emboss',
  apiPrefix: 'EMBOSS',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({}),
  normalizeConfig: (input) => normalizeEmptyConfig(input),
  processFile: (entry, config, usedNames, context) => processEmbossFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => toolkitApi('emboss', 1, ['image/png'], { grayscale: 'rounded-rec709-luma', kernel: [-2, -1, 0, -1, 0, 1, 0, 1, 2], offset: 128, edge: 'clamp+transparent-center-luma', semantics: EMBOSS_SEMANTICS, maxOperations: 36_000_000 }, { maxPixels: 4_000_000, maxEdge: 8192 }),
}
