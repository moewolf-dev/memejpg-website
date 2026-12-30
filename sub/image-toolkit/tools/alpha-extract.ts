import { normalizeAlphaExtractConfig } from '../core/alpha-extract'
import { processAlphaExtractFile } from '../browser/alpha-extract-process'
import { configureSchema } from '../automation/schemas/alpha-extract'
import { toolkitApi } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'alpha-extract',
  apiTool: 'alpha-extract',
  prefix: 'alpha',
  apiPrefix: 'ALPHA',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({}),
  normalizeConfig: (input) => normalizeAlphaExtractConfig(input, {}),
  processFile: (entry, config, usedNames) => processAlphaExtractFile(entry.file, config, { id: entry.id, usedNames }),
  capabilities: () => toolkitApi('alpha-extract', 1, ['image/png'], { grayscale: true, outputAlpha: 'opaque', sourceWithoutAlpha: 'white' }),
  result: {
    summary: ({ result, t }) => t('alpha.summary', {
      transparent: result.transparentPixels,
      partial: result.partialPixels,
      opaque: result.opaquePixels,
      width: result.width,
      height: result.height,
    }),
  },
}
