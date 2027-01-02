import { processSvgRasterizeFile, isSvgFile } from '../browser/svg-rasterize-process'
import { configureSchema } from '../automation/schemas/svg-rasterize'
import {
  DEFAULT_SVG_RASTERIZE_CONFIG,
  MAX_SVG_RASTER_INPUT_BYTES,
  MAX_SVG_RASTER_OUTPUT_BYTES,
  MAX_SVG_RASTER_SCALE,
  MAX_SVG_RASTER_WIDTH,
  MIN_SVG_RASTER_SCALE,
  MIN_SVG_RASTER_WIDTH,
  SVG_RASTERIZE_SEMANTICS,
  normalizeSvgRasterizeConfig,
  type SvgRasterizeConfig,
} from '../core/svg-rasterize'
import { MAX_SVG_NODES, MAX_SVG_PATH_COMMANDS } from '../core/svg-static'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'svg-rasterize',
  apiTool: 'svg-rasterize',
  prefix: 'svgraster',
  apiPrefix: 'SVGRASTER',
  picker: { mode: 'single', accept: 'image/svg+xml,.svg', validate: isSvgFile },
  preview: true,
  configureSchema,
  initialConfig: () => ({
    width: DEFAULT_SVG_RASTERIZE_CONFIG.width,
    scale: DEFAULT_SVG_RASTERIZE_CONFIG.scale,
    background: DEFAULT_SVG_RASTERIZE_CONFIG.background,
  }),
  normalizeConfig: (input, base) => normalizeSvgRasterizeConfig(input, base as SvgRasterizeConfig),
  processFile: (entry, config, usedNames, context) =>
    processSvgRasterizeFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'svg-rasterize',
    input: {
      formats: ['SVG'],
      syntax: 'strict static subset: svg/g/path/rect/circle/ellipse/line/polyline/polygon',
      maxFiles: 1,
      maxFileBytes: MAX_SVG_RASTER_INPUT_BYTES,
      maxNodes: MAX_SVG_NODES,
      maxPathCommands: MAX_SVG_PATH_COMMANDS,
    },
    output: {
      formats: ['image/png'],
      mime: 'image/png',
      maxEdge: 4096,
      maxPixels: 8_000_000,
      maxOutputBytes: MAX_SVG_RASTER_OUTPUT_BYTES,
      transparent: true,
      metadata: false,
    },
    defaults: { ...DEFAULT_SVG_RASTERIZE_CONFIG },
    ranges: {
      width: [MIN_SVG_RASTER_WIDTH, MAX_SVG_RASTER_WIDTH],
      scale: [MIN_SVG_RASTER_SCALE, MAX_SVG_RASTER_SCALE],
    },
    background: 'transparent or #rgb/#rrggbb',
    worker: 'restricted cancellable module worker (terminated on success/error/cancel/timeout)',
    semantics: SVG_RASTERIZE_SEMANTICS,
    notice: 'Rasterizes a strictly validated static SVG subset into a real transparent RGBA PNG preserving viewBox aspect ratio; no DOM insertion, no external resources, no WASM.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.svgRaster
      if (!report) return `${result.width}×${result.height} px`
      return t('sgra.summary', { width: report.width, height: report.height, shapes: report.shapes })
    },
    extras: [
      {
        tag: 'p',
        testId: 'svgraster-details',
        className: 'tk-muted',
        text: ({ result, t }) => {
          const report = result.svgRaster
          if (!report) return ''
          return t('sgra.status', {
            transparent: report.transparentPixels,
            partial: report.partialPixels,
            opaque: report.opaquePixels,
            bytes: report.outputBytes,
          })
        },
        visible: ({ result }) => Boolean(result.svgRaster),
      },
    ],
  },
}
