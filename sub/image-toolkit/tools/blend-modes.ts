import { BLEND_MODES, DEFAULT_BLEND_CONFIG, normalizeBlendConfig, type BlendConfig } from '../core/blend-modes'
import { processBlendFiles } from '../browser/blend-process'
import { configureSchema } from '../automation/schemas/blend-modes'
import { toolkitApi } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'blend-modes',
  apiTool: 'blend-modes',
  prefix: 'blend',
  apiPrefix: 'BLEND',
  picker: { mode: 'replace', maxFiles: 2 },
  exactTwo: true,
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_BLEND_CONFIG }),
  normalizeConfig: (input, base) => normalizeBlendConfig(input, base as BlendConfig),
  processFile: (entry, config, usedNames, context) => processBlendFiles([entry.file], config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  processEntries: (entries, config, usedNames, context) => processBlendFiles(entries.map((entry) => entry.file), config, { id: entries[0]?.id ?? 'blend', usedNames, isCancelled: context.isCancelled }).then((result) => [result]),
  minFiles: 2,
  capabilities: () => toolkitApi('blend-modes', 2, ['image/png'], { modes: [...BLEND_MODES], aligns: ['center', 'top-left', 'bottom-right'], compositing: 'source-over blend modes on base coordinates; premultiplied alpha' }),
  result: { summary: ({ result }) => `${result.mode} · ${result.align} · (${result.offsetX},${result.offsetY})` },
}
