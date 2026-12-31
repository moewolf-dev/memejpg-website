import { processPosterizeFile } from '../browser/posterize-process'
import { MAX_TOOLKIT_FILE_BYTES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/posterize'
import {
  DEFAULT_POSTERIZE_CONFIG,
  MAX_POSTERIZE_EDGE,
  MAX_POSTERIZE_OPERATIONS,
  MAX_POSTERIZE_PIXELS,
  normalizePosterizeConfig,
  POSTERIZE_MAX_LEVELS,
  POSTERIZE_MIN_LEVELS,
  POSTERIZE_SEMANTICS,
  type PosterizeConfig,
} from '../core/posterize'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'posterize',
  apiTool: 'posterize',
  prefix: 'posterize',
  apiPrefix: 'POSTERIZE',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_POSTERIZE_CONFIG }),
  normalizeConfig: (input, base) => normalizePosterizeConfig(input, base as PosterizeConfig),
  processFile: (entry, config, usedNames, context) =>
    processPosterizeFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'posterize',
    input: {
      formats: TOOLKIT_FORMATS,
      maxFiles: 1,
      maxFileBytes: MAX_TOOLKIT_FILE_BYTES,
      maxPixels: MAX_POSTERIZE_PIXELS,
      maxEdge: MAX_POSTERIZE_EDGE,
    },
    output: {
      formats: ['image/png'],
      maxPixels: MAX_POSTERIZE_PIXELS,
      maxEdge: MAX_POSTERIZE_EDGE,
      maxOperations: MAX_POSTERIZE_OPERATIONS,
    },
    defaults: { ...DEFAULT_POSTERIZE_CONFIG },
    levelsRange: [POSTERIZE_MIN_LEVELS, POSTERIZE_MAX_LEVELS],
    channels: 'R,G,B independent',
    alpha: 'preserved byte-for-byte; alpha=0 clears hidden RGB to (0,0,0,0)',
    semantics: POSTERIZE_SEMANTICS,
    notice: 'Independent per-channel posterization with 2..8 levels; preserves alpha and clears hidden RGB at alpha=0; not duotone, threshold/binarization or dithering.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.posterize
      if (!report) return `${result.width}×${result.height} px`
      return t('posterize.summary', { levels: report.levels, width: report.width, height: report.height })
    },
  },
}
