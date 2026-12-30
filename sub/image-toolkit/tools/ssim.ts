import { processSsimFiles } from '../browser/ssim-process'
import { downloadBlob, MAX_TOOLKIT_FILE_BYTES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/ssim'
import {
  DEFAULT_SSIM_CONFIG,
  MAX_SSIM_EDGE,
  MAX_SSIM_OPERATIONS,
  MAX_SSIM_PIXELS,
  SSIM_C1,
  SSIM_C2,
  SSIM_K1,
  SSIM_K2,
  SSIM_L,
  SSIM_MAX_WINDOW,
  SSIM_MIN_WINDOW,
  SSIM_SEMANTICS,
  normalizeSsimConfig,
  type SsimConfig,
} from '../core/ssim'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'ssim',
  apiTool: 'ssim',
  prefix: 'ssim',
  apiPrefix: 'SSIM',
  picker: { mode: 'append', maxFiles: 2 },
  exactTwo: true,
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_SSIM_CONFIG }),
  normalizeConfig: (input, base) => normalizeSsimConfig(input, base as SsimConfig),
  processFile: (entry, config, usedNames, context) =>
    processSsimFiles([entry.file], config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  processEntries: (entries, config, usedNames, context) =>
    processSsimFiles(
      entries.map((entry) => entry.file),
      config,
      { id: entries[0]?.id ?? 'ssim', usedNames, isCancelled: context.isCancelled },
    ).then((result) => [result]),
  minFiles: 2,
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'ssim',
    input: {
      formats: TOOLKIT_FORMATS,
      maxFiles: 2,
      order: ['image-a', 'image-b'],
      maxFileBytes: MAX_TOOLKIT_FILE_BYTES,
      maxPixels: MAX_SSIM_PIXELS,
      maxEdge: MAX_SSIM_EDGE,
    },
    output: { formats: ['image/png', 'application/json'], maxPixels: MAX_SSIM_PIXELS, maxEdge: MAX_SSIM_EDGE, maxOperations: MAX_SSIM_OPERATIONS },
    windowRange: [SSIM_MIN_WINDOW, SSIM_MAX_WINDOW],
    oddWindow: true,
    constants: { l: SSIM_L, k1: SSIM_K1, k2: SSIM_K2, c1: SSIM_C1, c2: SSIM_C2 },
    defaults: DEFAULT_SSIM_CONFIG,
    alphaRule: 'flatten over opaque background: comp=round((C*alpha+bg*(255-alpha))/255); alpha=0 uses background and never reads hidden RGB',
    luma: 'round(Rec.709 R,G,B) after flattening',
    boundary: 'reflect-101, including images smaller than the window',
    semantics: SSIM_SEMANTICS,
    notice: 'Local SSIM map and arithmetic mean under documented settings; not a pixel-difference map or a guarantee of visual quality.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.ssim
      if (!report) return `${result.width}×${result.height} px`
      return t('ssim.summary', {
        width: report.width,
        height: report.height,
        window: report.windowSize,
        mssim: report.mssim.toFixed(6),
        min: report.min.toFixed(6),
        max: report.max.toFixed(6),
      })
    },
  },
  actions: (ctx) => [
    {
      testId: 'ssim-download',
      label: ctx.t('nav.download'),
      visible: Boolean(ctx.selectedResult),
      onClick: () => {
        if (ctx.selectedResult) ctx.downloadResult(ctx.selectedResult)
      },
    },
    {
      testId: 'ssim-download-json',
      label: ctx.t('sizeReport.exportJson'),
      visible: Boolean(ctx.selectedResult),
      onClick: () => {
        const result = ctx.selectedResult
        if (result?.reportBlob && result.reportName) downloadBlob(result.reportBlob, result.reportName)
      },
    },
  ],
}
