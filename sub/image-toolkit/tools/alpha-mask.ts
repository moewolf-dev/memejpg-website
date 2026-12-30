import { ALPHA_MASK_SEMANTICS } from '../core/alpha-mask'
import { processAlphaMaskFiles } from '../browser/alpha-mask-process'
import { configureSchema } from '../automation/schemas/alpha-mask'
import { normalizeEmptyConfig, toolkitApi } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'alpha-mask',
  apiTool: 'alpha-mask',
  prefix: 'amask',
  apiPrefix: 'ALPHAMASK',
  picker: { mode: 'append', maxFiles: 2 },
  exactTwo: true,
  preview: true,
  configureSchema,
  initialConfig: () => ({}),
  normalizeConfig: (input) => normalizeEmptyConfig(input),
  processFile: (entry, config, usedNames, context) => processAlphaMaskFiles([entry.file], config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  processEntries: (entries, config, usedNames, context) => processAlphaMaskFiles(entries.map((entry) => entry.file), config, { id: entries[0]?.id ?? 'alpha-mask', usedNames, isCancelled: context.isCancelled }).then((result) => [result]),
  minFiles: 2,
  capabilities: () => toolkitApi('alpha-mask', 2, ['image/png'], { order: ['base', 'mask'], mask: 'rounded-rec709-luma', alpha: 'round(baseAlpha*maskValue/255)', alphaSemantics: ALPHA_MASK_SEMANTICS, rejectsSizeMismatch: true }),
}
