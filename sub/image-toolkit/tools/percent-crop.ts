import { DEFAULT_PERCENT_CROP_CONFIG, normalizePercentCropConfig, type PercentCropConfig } from '../core/percent-crop'
import { processPercentCropFile } from '../browser/percent-crop-process'
import { configureSchema } from '../automation/schemas/percent-crop'
import { toolkitApi } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'percent-crop',
  apiTool: 'percent-crop',
  prefix: 'crop',
  apiPrefix: 'CROP',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_PERCENT_CROP_CONFIG }),
  normalizeConfig: (input, base) => normalizePercentCropConfig(input, base as PercentCropConfig),
  processFile: (entry, config, usedNames, context) => processPercentCropFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => toolkitApi('percent-crop', 1, ['image/png'], { percentRange: [0, 100], rounding: 'round+clamp', minSize: [1, 1] }),
}
