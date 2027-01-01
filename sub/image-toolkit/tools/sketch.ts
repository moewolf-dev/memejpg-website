import { processSketchFile } from '../browser/sketch-process'
import { MAX_TOOLKIT_FILE_BYTES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/sketch'
import {
  DEFAULT_SKETCH_CONFIG,
  MAX_SKETCH_EDGE,
  MAX_SKETCH_OPERATIONS,
  MAX_SKETCH_PIXELS,
  MAX_SKETCH_RADIUS,
  MIN_SKETCH_RADIUS,
  normalizeSketchConfig,
  SKETCH_SEMANTICS,
  type SketchConfig,
} from '../core/sketch'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'sketch',
  apiTool: 'sketch',
  prefix: 'sketch',
  apiPrefix: 'SKETCH',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_SKETCH_CONFIG }),
  normalizeConfig: (input, base) => normalizeSketchConfig(input, base as SketchConfig),
  processFile: (entry, config, usedNames, context) =>
    processSketchFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'sketch',
    input: {
      formats: TOOLKIT_FORMATS,
      maxFiles: 1,
      maxFileBytes: MAX_TOOLKIT_FILE_BYTES,
      maxPixels: MAX_SKETCH_PIXELS,
      maxEdge: MAX_SKETCH_EDGE,
    },
    output: {
      formats: ['image/png'],
      maxPixels: MAX_SKETCH_PIXELS,
      maxEdge: MAX_SKETCH_EDGE,
      maxOperations: MAX_SKETCH_OPERATIONS,
    },
    defaults: { ...DEFAULT_SKETCH_CONFIG },
    radiusRange: [MIN_SKETCH_RADIUS, MAX_SKETCH_RADIUS],
    sigmaRule: 'sigma=radius/2',
    pipeline: 'rounded Rec.709 grayscale; invert=255-gray; normalized separable Gaussian blur of inverted grayscale with replicate border; color-dodge out=min(255,round(gray*255/(255-blurredInverted))) with denominator>=1 and gray=0 => 0',
    alpha: 'visible alpha preserved byte-for-byte; alpha=0 clears RGB and is treated as white paper 255 for blur',
    distinction: 'pencil sketch tonal shading, not edge detection and not binary thresholding',
    semantics: SKETCH_SEMANTICS,
    notice: 'Pencil sketch via grayscale inversion, Gaussian smoothing and color-dodge composite preserving tonal levels and alpha; not an edge detector renamed.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.sketch
      if (!report) return `${result.width}×${result.height} px`
      return t('sketch.summary', { radius: report.radius, width: report.width, height: report.height })
    },
  },
}
