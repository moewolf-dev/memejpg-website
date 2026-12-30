import { DEFAULT_SPRITE_PACK_CONFIG, MAX_SPRITE_PACK_FILES, MAX_SPRITE_PACK_PADDING, MAX_SPRITE_PACK_PIXELS, MAX_SPRITE_PACK_WIDTH, normalizeSpritePackConfig, type SpritePackConfig } from '../core/sprite-pack'
import { processSpritePackFiles } from '../browser/sprite-pack-process'
import { MAX_TOOLKIT_FILES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/sprite-pack'
import { toolkitApi } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'sprite-pack',
  apiTool: 'sprite-pack',
  prefix: 'pack',
  apiPrefix: 'PACK',
  picker: { mode: 'append', maxFiles: MAX_SPRITE_PACK_FILES },
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_SPRITE_PACK_CONFIG }),
  normalizeConfig: (input, base) => normalizeSpritePackConfig(input, base as SpritePackConfig),
  processFile: (entry, config, usedNames, context) => processSpritePackFiles([entry.file], config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  processEntries: (entries, config, usedNames, context) => processSpritePackFiles(entries.map((entry) => entry.file), config, { id: entries[0]?.id ?? 'pack', usedNames, isCancelled: context.isCancelled }).then((result) => [result]),
  minFiles: 1,
  capabilities: () => toolkitApi('sprite-pack', MAX_TOOLKIT_FILES, ['application/zip', 'image/png', 'application/json'], { maxWidthRange: [4, MAX_SPRITE_PACK_WIDTH], paddingRange: [0, MAX_SPRITE_PACK_PADDING], maxOutputPixels: MAX_SPRITE_PACK_PIXELS, deterministicDuplicateNames: true, safeOutputPaths: ['atlas.png', 'atlas.json'], roundTripWith: 'sprite-split' }),
  result: { dimensions: false, summary: ({ result }) => `${result.frameCount} PNG + JSON · ${result.width}×${result.height}` },
}
