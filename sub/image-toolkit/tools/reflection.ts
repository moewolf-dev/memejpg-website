import { processReflectionFile } from '../browser/reflection-process'
import { MAX_TOOLKIT_FILE_BYTES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/reflection'
import {
  DEFAULT_REFLECTION_CONFIG,
  MAX_REFLECTION_EDGE,
  MAX_REFLECTION_GAP,
  MAX_REFLECTION_OPERATIONS,
  MAX_REFLECTION_OUTPUT_PIXELS,
  MAX_REFLECTION_PIXELS,
  normalizeReflectionConfig,
  REFLECTION_SEMANTICS,
  type ReflectionConfig,
} from '../core/reflection'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'reflection',
  apiTool: 'reflection',
  prefix: 'reflect',
  apiPrefix: 'REFLECT',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_REFLECTION_CONFIG }),
  normalizeConfig: (input, base) => normalizeReflectionConfig(input, base as ReflectionConfig),
  processFile: (entry, config, usedNames, context) =>
    processReflectionFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'reflection',
    input: {
      formats: TOOLKIT_FORMATS,
      maxFiles: 1,
      maxFileBytes: MAX_TOOLKIT_FILE_BYTES,
      maxPixels: MAX_REFLECTION_PIXELS,
      maxEdge: MAX_REFLECTION_EDGE,
    },
    output: {
      formats: ['image/png'],
      maxPixels: MAX_REFLECTION_OUTPUT_PIXELS,
      maxEdge: MAX_REFLECTION_EDGE,
      maxOperations: MAX_REFLECTION_OPERATIONS,
    },
    defaults: { ...DEFAULT_REFLECTION_CONFIG },
    ranges: {
      gap: [0, MAX_REFLECTION_GAP],
      heightPercent: [1, 100],
      opacity: [0, 100],
    },
    geometry: 'outputWidth=sourceWidth; outputHeight=sourceHeight+gap+max(1,round(sourceHeight*heightPercent/100)); original rows preserved byte-for-byte; gap transparent; bottom rows mirrored and alpha faded from opacity to 0',
    semantics: REFLECTION_SEMANTICS,
    notice: 'Keeps the original image and extends the canvas below with an explicit transparent gap, mirror reflection height and fading opacity; not a simple flip or drop shadow.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.reflection
      if (!report) return `${result.width}×${result.height} px`
      return t('reflection.summary', {
        gap: report.gap,
        height: report.reflectionHeight,
        opacity: report.opacity,
      })
    },
  },
}
