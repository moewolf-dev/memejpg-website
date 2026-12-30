import { DEFAULT_ROTATE_EXPAND_CONFIG, normalizeRotateExpandConfig, type RotateExpandConfig } from '../core/rotate-expand'
import { processRotateExpandFile } from '../browser/rotate-expand-process'
import { configureSchema } from '../automation/schemas/rotate-expand'
import { toolkitApi } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'rotate-expand',
  apiTool: 'rotate-expand',
  prefix: 'rotate',
  apiPrefix: 'ROTATE',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_ROTATE_EXPAND_CONFIG }),
  normalizeConfig: (input, base) => normalizeRotateExpandConfig(input, base as RotateExpandConfig),
  processFile: (entry, config, usedNames, context) => processRotateExpandFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => toolkitApi('rotate-expand', 1, ['image/png'], { background: 'transparent', interpolation: 'nearest-neighbor', clockwisePositive: true }),
  result: { summary: ({ result }) => `${result.angle}° · ${result.width}×${result.height} px` },
}
