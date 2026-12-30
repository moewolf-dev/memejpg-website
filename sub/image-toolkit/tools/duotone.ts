import { DEFAULT_DUOTONE_CONFIG, normalizeDuotoneConfig, type DuotoneConfig } from '../core/duotone'
import { processDuotoneFile } from '../browser/duotone-process'
import { configureSchema } from '../automation/schemas/duotone'
import { toolkitApi } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'duotone',
  apiTool: 'duotone',
  prefix: 'duotone',
  apiPrefix: 'DUOTONE',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_DUOTONE_CONFIG }),
  normalizeConfig: (input, base) => normalizeDuotoneConfig(input, base as DuotoneConfig),
  processFile: (entry, config, usedNames) => processDuotoneFile(entry.file, config, { id: entry.id, usedNames }),
  capabilities: () => toolkitApi('duotone', 1, ['image/png'], { luminance: 'rec709', interpolation: 'oklab', alphaPreserved: true }),
  result: { summary: ({ result }) => `${result.shadow} → ${result.highlight}` },
}
