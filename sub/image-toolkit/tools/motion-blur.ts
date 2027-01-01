import { processMotionBlurFile } from '../browser/motion-blur-process'
import { MAX_TOOLKIT_FILE_BYTES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/motion-blur'
import {
  DEFAULT_MOTION_CONFIG,
  MAX_MOTION_ANGLE,
  MAX_MOTION_EDGE,
  MAX_MOTION_LENGTH,
  MAX_MOTION_OPERATIONS,
  MAX_MOTION_PIXELS,
  MIN_MOTION_ANGLE,
  MIN_MOTION_LENGTH,
  MOTION_SEMANTICS,
  normalizeMotionConfig,
  type MotionConfig,
} from '../core/motion-blur'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'motion-blur',
  apiTool: 'motion-blur',
  prefix: 'motion',
  apiPrefix: 'MOTION',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_MOTION_CONFIG }),
  normalizeConfig: (input, base) => normalizeMotionConfig(input, base as MotionConfig),
  processFile: (entry, config, usedNames, context) =>
    processMotionBlurFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'motion-blur',
    input: {
      formats: TOOLKIT_FORMATS,
      maxFiles: 1,
      maxFileBytes: MAX_TOOLKIT_FILE_BYTES,
      maxPixels: MAX_MOTION_PIXELS,
      maxEdge: MAX_MOTION_EDGE,
    },
    output: {
      formats: ['image/png'],
      maxPixels: MAX_MOTION_PIXELS,
      maxEdge: MAX_MOTION_EDGE,
      maxOperations: MAX_MOTION_OPERATIONS,
    },
    defaults: { ...DEFAULT_MOTION_CONFIG },
    angleRange: [MIN_MOTION_ANGLE, MAX_MOTION_ANGLE],
    lengthRange: [MIN_MOTION_LENGTH, MAX_MOTION_LENGTH],
    kernel: 'linear PSF: length equal taps from -(length-1)/2 to +(length-1)/2 along (cos angle, sin angle)',
    boundary: 'clamp/replicate edge coordinates, bilinear interpolation',
    alpha: 'premultiplied RGBA; alpha=0 hidden RGB never read; unpremultiplied output; length=1 preserves visible RGBA',
    direction: '0 horizontal, 90 vertical; positive angle clockwise in image y-down coordinates',
    security: 'not a secure privacy redaction/obfuscation tool; blur may be insufficient or reversible',
    semantics: MOTION_SEMANTICS,
    notice: 'Directional linear motion blur with explicit angle/length kernel, premultiplied alpha and replicate borders; not a region blur and not advertised as secure redaction.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.motion
      if (!report) return `${result.width}×${result.height} px`
      return t('motion.summary', { angle: report.angle, length: report.length, width: report.width, height: report.height })
    },
  },
}
