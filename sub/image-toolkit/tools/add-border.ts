import { DEFAULT_BORDER_CONFIG, MAX_BORDER_SIDE, normalizeBorderConfig, type BorderConfig } from '../core/border'
import { processBorderFile } from '../browser/border-process'
import { configureSchema } from '../automation/schemas/add-border'
import { toolkitApi } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'add-border',
  apiTool: 'add-border',
  prefix: 'border',
  apiPrefix: 'BORDER',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_BORDER_CONFIG }),
  normalizeConfig: (input, base) => normalizeBorderConfig(input, base as BorderConfig),
  processFile: (entry, config, usedNames) => processBorderFile(entry.file, config, { id: entry.id, usedNames }),
  capabilities: () => toolkitApi('add-border', 1, ['image/png'], { sideRange: [0, MAX_BORDER_SIDE], borderColors: ['hex', 'transparent'], preservesSourcePixels: true }),
  result: { summary: ({ result }) => `${result.top}/${result.right}/${result.bottom}/${result.left} · ${result.transparent ? 'alpha=0' : result.color}` },
}
