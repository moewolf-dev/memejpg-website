import { processBlurBackgroundFile } from '../browser/blur-background-process'
import { MAX_TOOLKIT_FILE_BYTES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/blur-background'
import {
  BLUR_BACKGROUND_SEMANTICS,
  DEFAULT_BLUR_BACKGROUND_CONFIG,
  MAX_BLURBG_OPERATIONS,
  MAX_BLURBG_OUTPUT_PIXELS,
  MAX_BLURBG_RADIUS,
  MAX_BLURBG_SOURCE_EDGE,
  MAX_BLURBG_SOURCE_PIXELS,
  MAX_BLURBG_TARGET,
  MIN_BLURBG_RADIUS,
  MIN_BLURBG_TARGET,
  normalizeBlurBackgroundConfig,
  type BlurBackgroundConfig,
} from '../core/blur-background'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'blur-background',
  apiTool: 'blur-background',
  prefix: 'blurbg',
  apiPrefix: 'BLURBG',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_BLUR_BACKGROUND_CONFIG }),
  normalizeConfig: (input, base) => normalizeBlurBackgroundConfig(input, base as BlurBackgroundConfig),
  processFile: (entry, config, usedNames, context) =>
    processBlurBackgroundFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'blur-background',
    input: {
      formats: TOOLKIT_FORMATS,
      maxFiles: 1,
      maxFileBytes: MAX_TOOLKIT_FILE_BYTES,
      maxPixels: MAX_BLURBG_SOURCE_PIXELS,
      maxEdge: MAX_BLURBG_SOURCE_EDGE,
    },
    output: {
      formats: ['image/png'],
      pngColorType: 6,
      bitDepth: 8,
      maxPixels: MAX_BLURBG_OUTPUT_PIXELS,
      maxEdge: MAX_BLURBG_TARGET,
      maxOperations: MAX_BLURBG_OPERATIONS,
    },
    defaults: { ...DEFAULT_BLUR_BACKGROUND_CONFIG },
    targetRange: [MIN_BLURBG_TARGET, MAX_BLURBG_TARGET],
    blurRadiusRange: [MIN_BLURBG_RADIUS, MAX_BLURBG_RADIUS],
    background: 'explicit #rrggbb used to flatten background layer before cover crop/blur; foreground alpha still reveals blurred background',
    geometry: 'background=cover scale/crop centered + separable Gaussian blur; foreground=contain scale complete sharp centered by floor offset',
    worker: 'restricted cancellable module worker (terminated on success/error/cancel/timeout)',
    semantics: BLUR_BACKGROUND_SEMANTICS,
    notice: 'Sharp complete foreground contain-centered over cover-cropped blurred background with explicit transparent background flattening and source-over compositing; not a plain solid-color/transparent contain pad.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.blurBg
      if (!report) return `${result.width}×${result.height} px`
      return t('blurbg.summary', {
        width: report.width,
        height: report.height,
        radius: report.blurRadius,
        fgWidth: report.foreground.width,
        fgHeight: report.foreground.height,
      })
    },
  },
}
