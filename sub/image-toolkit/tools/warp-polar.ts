import { MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_FILES, MAX_TOOLKIT_PIXELS } from '../browser/image-io'
import { processWarpPolarFile } from '../browser/warp-polar-process'
import { configureSchema } from '../automation/schemas/warp-polar'
import {
  DEFAULT_WARP_POLAR_CONFIG,
  MAX_POLAR_OPERATIONS,
  MAX_POLAR_OUTPUT_EDGE,
  MAX_POLAR_OUTPUT_PIXELS,
  WARP_POLAR_SEMANTICS,
  normalizeWarpPolarConfig,
  type WarpPolarConfig,
} from '../core/warp-polar'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'warp-polar',
  apiTool: 'warp-polar',
  prefix: 'polar',
  apiPrefix: 'POLAR',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_WARP_POLAR_CONFIG }),
  normalizeConfig: (input, base) => normalizeWarpPolarConfig(input, base as WarpPolarConfig),
  processFile: (entry, config, usedNames, context) =>
    processWarpPolarFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'warp-polar',
    input: { formats: TOOLKIT_FORMATS, maxFiles: Math.min(1, MAX_TOOLKIT_FILES), maxFileBytes: MAX_TOOLKIT_FILE_BYTES, maxPixels: MAX_TOOLKIT_PIXELS, maxEdge: MAX_TOOLKIT_EDGE },
    output: { formats: ['image/png'], maxEdge: MAX_POLAR_OUTPUT_EDGE, maxPixels: MAX_POLAR_OUTPUT_PIXELS, maxOperations: MAX_POLAR_OPERATIONS },
    mapping: 'cartesian-to-linear-polar',
    axes: { x: 'radius 0..maxRadius', y: 'angle 0..2pi' },
    center: 'percent 0..100 of width-1 and height-1',
    maxRadius: '(min(width,height)-1)/2 source pixels from center',
    angleStart: '0 at +X (right)',
    angleDirection: 'clockwise toward +Y (screen down)',
    interpolation: 'nearest-neighbor',
    boundary: 'transparent (0,0,0,0); alpha=0 clears hidden RGB',
    defaults: DEFAULT_WARP_POLAR_CONFIG,
    semantics: WARP_POLAR_SEMANTICS,
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) =>
      result.polar
        ? t('polar.summary', {
            width: result.width,
            height: result.height,
            cx: result.polar.centerX,
            cy: result.polar.centerY,
            radius: Number(result.polar.maxRadius.toFixed(2)),
          })
        : `${result.width}×${result.height} px`,
  },
}
