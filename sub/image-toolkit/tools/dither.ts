import { DEFAULT_DITHER_CONFIG, DITHER_BAYER4, DITHER_LEVELS, DITHER_MODES, DITHER_SEMANTICS, MAX_DITHER_EDGE, MAX_DITHER_PIXELS, normalizeDitherConfig, type DitherConfig } from '../core/dither'
import { processDitherFile } from '../browser/dither-process'
import { configureSchema } from '../automation/schemas/dither'
import { toolkitApi } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'dither',
  apiTool: 'dither',
  prefix: 'dither',
  apiPrefix: 'DITHER',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_DITHER_CONFIG }),
  normalizeConfig: (input, base) => normalizeDitherConfig(input, base as DitherConfig),
  processFile: (entry, config, usedNames, context) => processDitherFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => toolkitApi('dither', 1, ['image/png'], { modes: [...DITHER_MODES], levels: [...DITHER_LEVELS], palette: '2/4/8 grayscale', bayerMatrix: [...DITHER_BAYER4], bayerOrigin: 'top-left', bayerOffset: '(M+.5)/16-.5', bayerSpread: '255/(levels-1)', floydWeights: [7, 3, 5, 1], floydDivisor: 16, floydScan: 'L->R top->bottom', floydBuffer: 'two rows', alpha: 'kept; zero=RGB0/no-propagation', semantics: DITHER_SEMANTICS }, { maxPixels: MAX_DITHER_PIXELS, maxEdge: MAX_DITHER_EDGE }),
}
