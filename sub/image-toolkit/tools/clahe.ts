import { CLAHE_MAX_CLIP, CLAHE_MAX_TILES, CLAHE_MIN_CLIP, CLAHE_MIN_TILES, CLAHE_SEMANTICS, DEFAULT_CLAHE_CONFIG, MAX_CLAHE_EDGE, MAX_CLAHE_PIXELS, MAX_CLAHE_OPERATIONS, normalizeClaheConfig, type ClaheConfig } from '../core/clahe'
import { processClaheFile } from '../browser/clahe-process'
import { configureSchema } from '../automation/schemas/clahe'
import { toolkitApi } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'clahe',
  apiTool: 'clahe',
  prefix: 'clahe',
  apiPrefix: 'CLAHE',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_CLAHE_CONFIG }),
  normalizeConfig: (input, base) => normalizeClaheConfig(input, base as ClaheConfig),
  processFile: (entry, config, usedNames, context) => processClaheFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => toolkitApi('clahe', 1, ['image/png'], { clip: [CLAHE_MIN_CLIP, CLAHE_MAX_CLIP], tiles: [CLAHE_MIN_TILES, CLAHE_MAX_TILES], defaults: DEFAULT_CLAHE_CONFIG, alpha: 'kept; zero=excluded/RGB0', semantics: CLAHE_SEMANTICS, maxOperations: MAX_CLAHE_OPERATIONS }, { maxPixels: MAX_CLAHE_PIXELS, maxEdge: MAX_CLAHE_EDGE }),
}
