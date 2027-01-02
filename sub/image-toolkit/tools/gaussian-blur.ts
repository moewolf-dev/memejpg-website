import { processGaussianBlurFile } from '../browser/gaussian-blur-process'
import { MAX_TOOLKIT_FILE_BYTES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/gaussian-blur'
import {
  DEFAULT_GAUSSIAN_CONFIG,
  GAUSSIAN_BLUR_SEMANTICS,
  MAX_GAUSSIAN_EDGE,
  MAX_GAUSSIAN_OPERATIONS,
  MAX_GAUSSIAN_PIXELS,
  MAX_GAUSSIAN_RADIUS,
  MIN_GAUSSIAN_RADIUS,
  MIN_GAUSSIAN_SIGMA,
  MAX_GAUSSIAN_SIGMA,
  normalizeGaussianConfig,
  type GaussianConfig,
} from '../core/gaussian-blur'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'gaussian-blur',
  apiTool: 'gaussian-blur',
  prefix: 'gauss',
  apiPrefix: 'GAUSS',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_GAUSSIAN_CONFIG }),
  normalizeConfig: (input, base) => normalizeGaussianConfig(input, base as GaussianConfig),
  processFile: (entry, config, usedNames, context) =>
    processGaussianBlurFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'gaussian-blur',
    input: {
      formats: TOOLKIT_FORMATS,
      maxFiles: 1,
      maxFileBytes: MAX_TOOLKIT_FILE_BYTES,
      maxPixels: MAX_GAUSSIAN_PIXELS,
      maxEdge: MAX_GAUSSIAN_EDGE,
    },
    output: {
      formats: ['image/png'],
      pngColorType: 6,
      bitDepth: 8,
      maxPixels: MAX_GAUSSIAN_PIXELS,
      maxEdge: MAX_GAUSSIAN_EDGE,
      maxOperations: MAX_GAUSSIAN_OPERATIONS,
    },
    defaults: { ...DEFAULT_GAUSSIAN_CONFIG },
    sigmaRange: [MIN_GAUSSIAN_SIGMA, MAX_GAUSSIAN_SIGMA],
    radiusRange: [MIN_GAUSSIAN_RADIUS, MAX_GAUSSIAN_RADIUS],
    boundaries: ['clamp', 'reflect', 'wrap'],
    kernel: 'normalized exp(-k^2/(2*sigma^2)) for integer offsets -radius..radius',
    alpha: 'premultiplied RGBA convolution; alpha=0 hidden RGB never read; unpremultiplied output; output alpha=0 clears RGB',
    worker: 'restricted cancellable module worker (terminated on success/error/cancel/timeout)',
    semantics: GAUSSIAN_BLUR_SEMANTICS,
    notice: 'Full-canvas separable Gaussian blur with explicit sigma/radius/boundary and premultiplied alpha; not motion blur, not sharpening and not median denoise.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.gaussian
      if (!report) return `${result.width}×${result.height} px`
      return t('gauss.summary', {
        sigma: report.sigma,
        radius: report.radius,
        boundary: t(`gauss.${report.boundary}`),
        width: report.width,
        height: report.height,
      })
    },
  },
}
