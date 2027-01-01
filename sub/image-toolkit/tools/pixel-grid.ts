import { processPixelGridFile } from '../browser/pixel-grid-process'
import { MAX_TOOLKIT_FILE_BYTES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/pixel-grid'
import {
  DEFAULT_PIXEL_GRID_CONFIG,
  GRID_RULER_PX,
  MAX_GRID_LABEL_EVERY,
  MAX_GRID_OPERATIONS,
  MAX_GRID_OUTPUT_BYTES,
  MAX_GRID_OUTPUT_EDGE,
  MAX_GRID_OUTPUT_PIXELS,
  MAX_GRID_SCALE,
  MAX_GRID_SOURCE_EDGE,
  MAX_GRID_SOURCE_PIXELS,
  MIN_GRID_LABEL_EVERY,
  MIN_GRID_SCALE,
  normalizePixelGridConfig,
  PIXEL_GRID_SEMANTICS,
  type PixelGridConfig,
} from '../core/pixel-grid'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'pixel-grid',
  apiTool: 'pixel-grid',
  prefix: 'pgrid',
  apiPrefix: 'PGRID',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_PIXEL_GRID_CONFIG }),
  normalizeConfig: (input, base) => normalizePixelGridConfig(input, base as PixelGridConfig),
  processFile: (entry, config, usedNames, context) =>
    processPixelGridFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'pixel-grid',
    input: {
      formats: TOOLKIT_FORMATS,
      maxFiles: 1,
      maxFileBytes: MAX_TOOLKIT_FILE_BYTES,
      maxPixels: MAX_GRID_SOURCE_PIXELS,
      maxEdge: MAX_GRID_SOURCE_EDGE,
    },
    output: {
      formats: ['image/png'],
      pngColorType: 6,
      bitDepth: 8,
      maxEdge: MAX_GRID_OUTPUT_EDGE,
      maxPixels: MAX_GRID_OUTPUT_PIXELS,
      maxOperations: MAX_GRID_OPERATIONS,
      maxOutputBytes: MAX_GRID_OUTPUT_BYTES,
    },
    defaults: { ...DEFAULT_PIXEL_GRID_CONFIG },
    scaleRange: [MIN_GRID_SCALE, MAX_GRID_SCALE],
    labelEveryRange: [MIN_GRID_LABEL_EVERY, MAX_GRID_LABEL_EVERY],
    rulerPx: GRID_RULER_PX,
    geometry: 'outputWidth=ruler+sourceWidth*scale; outputHeight=ruler+sourceHeight*scale; cell (x,y) aligns at (ruler+x*scale, ruler+y*scale)',
    inspector: 'preview reports original source x,y and RGBA; transparent pixels use checkerboard cell background',
    worker: 'restricted cancellable module worker (terminated on success/error/cancel/timeout)',
    semantics: PIXEL_GRID_SEMANTICS,
    notice: 'Ruler-aligned pixel grid PNG with coordinate labels, grid lines, checkerboard transparency and interactive source x,y/RGBA inspection; not simple upscale or nine-grid slicing.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.pixelGrid
      if (!report) return `${result.width}×${result.height} px`
      return t('pixelGrid.summary', {
        scale: report.scale,
        every: report.labelEvery,
        width: report.outputWidth,
        height: report.outputHeight,
      })
    },
  },
}
