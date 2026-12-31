import { processAlphaFeatherFile } from '../browser/alpha-feather-process'
import { MAX_TOOLKIT_FILE_BYTES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/alpha-feather'
import {
  DEFAULT_FEATHER_CONFIG,
  FEATHER_SEMANTICS,
  MAX_FEATHER_EDGE,
  MAX_FEATHER_OPERATIONS,
  MAX_FEATHER_PIXELS,
  MAX_FEATHER_RADIUS,
  MIN_FEATHER_RADIUS,
  normalizeFeatherConfig,
  type FeatherConfig,
} from '../core/alpha-feather'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'alpha-feather',
  apiTool: 'alpha-feather',
  prefix: 'feather',
  apiPrefix: 'FEATHER',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_FEATHER_CONFIG }),
  normalizeConfig: (input, base) => normalizeFeatherConfig(input, base as FeatherConfig),
  processFile: (entry, config, usedNames, context) =>
    processAlphaFeatherFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'alpha-feather',
    input: {
      formats: TOOLKIT_FORMATS,
      maxFiles: 1,
      maxFileBytes: MAX_TOOLKIT_FILE_BYTES,
      maxPixels: MAX_FEATHER_PIXELS,
      maxEdge: MAX_FEATHER_EDGE,
    },
    output: {
      formats: ['image/png'],
      maxPixels: MAX_FEATHER_PIXELS,
      maxEdge: MAX_FEATHER_EDGE,
      maxOperations: MAX_FEATHER_OPERATIONS,
    },
    defaults: { ...DEFAULT_FEATHER_CONFIG },
    radiusRange: [MIN_FEATHER_RADIUS, MAX_FEATHER_RADIUS],
    sigmaRule: 'sigma=radius/2',
    kernel: 'separable Gaussian, length 2*radius+1, replicate-border clamping',
    alphaOnly: true,
    colorPropagation: 'original alpha>0 pixels keep RGB unchanged; newly visible alpha=0->positive pixels take nearest original visible RGB by Chebyshev 8-neighbor BFS seeded row-major, fixed neighbor order, depth<=radius; hidden RGB never read, alpha=0 output cleared',
    semantics: FEATHER_SEMANTICS,
    notice: 'Feathers only the alpha contour with a separable Gaussian; preserves visible RGB and propagates nearest visible color into newly visible pixels without hidden-RGB leaks or black edges; replicate borders; not an ordinary RGB blur.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.feather
      if (!report) return `${result.width}×${result.height} px`
      return t('feather.summary', { radius: report.radius, width: report.width, height: report.height })
    },
  },
}
