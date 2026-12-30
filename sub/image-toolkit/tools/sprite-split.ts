import { DEFAULT_SPRITE_SPLIT_CONFIG, normalizeSpriteSplitConfig, type SpriteSplitConfig } from '../core/sprite-split'
import { processSpriteSplitFile } from '../browser/sprite-split-process'
import { configureSchema } from '../automation/schemas/sprite-split'
import { toolkitApi } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'sprite-split',
  apiTool: 'sprite-split',
  prefix: 'sprite',
  apiPrefix: 'SPRITE',
  picker: { mode: 'single' },
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_SPRITE_SPLIT_CONFIG, frames: [] }),
  normalizeConfig: (input, base) => normalizeSpriteSplitConfig(input, base as SpriteSplitConfig),
  processFile: (entry, config, usedNames, context) => processSpriteSplitFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => toolkitApi('sprite-split', 1, ['application/zip', 'image/png'], { schema: '{"frames":[{"name":"safe-basename","x":0,"y":0,"w":16,"h":16}]}', maxFrames: 128, validatesBoundsDuplicatesAndNames: true, externalUrls: false }),
  result: { dimensions: false, summary: ({ result }) => `${result.frameCount} PNG · ${result.width}×${result.height}` },
}
