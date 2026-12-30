import { MASK_ALPHA_SEMANTICS } from '../core/mask-coverage'
import { processMaskCoverageFile } from '../browser/mask-coverage-process'
import { configureSchema } from '../automation/schemas/mask-coverage'
import { normalizeEmptyConfig, toolkitApi } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'mask-coverage',
  apiTool: 'mask-coverage',
  prefix: 'mask',
  apiPrefix: 'MASK',
  picker: { mode: 'single' },
  configureSchema,
  initialConfig: () => ({}),
  normalizeConfig: (input) => normalizeEmptyConfig(input),
  processFile: (entry, config, usedNames, context) => processMaskCoverageFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => toolkitApi('mask-coverage', 1, ['application/json'], { alphaSemantics: MASK_ALPHA_SEMANTICS, exportsReport: 'mask-coverage.json' }),
  result: {
    summary: ({ result }) => {
      const box = result.boundingBox
      return `${result.transparentPixels}T · ${result.semiTransparentPixels}S · ${result.opaquePixels}O · ${box ? `${box.x},${box.y} ${box.width}×${box.height}` : '∅'}`
    },
  },
}
