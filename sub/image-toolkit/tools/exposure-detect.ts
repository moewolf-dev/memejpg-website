import { DEFAULT_EXPOSURE_CONFIG, EXPOSURE_ALPHA_SEMANTICS, EXPOSURE_HIGHLIGHT_HEX, EXPOSURE_LUMA, EXPOSURE_SHADOW_HEX, MAX_EXPOSURE_THRESHOLD, normalizeExposureConfig, type ExposureConfig } from '../core/exposure-detect'
import { processExposureFile } from '../browser/exposure-process'
import { downloadBlob } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/exposure-detect'
import { toolkitApi } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'exposure-detect',
  apiTool: 'exposure-detect',
  prefix: 'exposure',
  apiPrefix: 'EXPOSE',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_EXPOSURE_CONFIG }),
  normalizeConfig: (input, base) => normalizeExposureConfig(input, base as ExposureConfig),
  processFile: (entry, config, usedNames) => processExposureFile(entry.file, config, { id: entry.id, usedNames }),
  capabilities: () => toolkitApi('exposure-detect', 1, ['image/png', 'application/json'], { thresholdRange: [0, MAX_EXPOSURE_THRESHOLD], luma: EXPOSURE_LUMA, alphaSemantics: EXPOSURE_ALPHA_SEMANTICS, markers: { highlight: EXPOSURE_HIGHLIGHT_HEX, shadow: EXPOSURE_SHADOW_HEX }, exportsReport: 'exposure-report.json' }),
  result: { summary: ({ result }) => `${result.highlightPixels} H · ${result.shadowPixels} S · ${result.normalPixels} N · ${result.transparentPixels} T` },
  actions: (ctx) => [
    {
      testId: 'exposure-download-report',
      label: `${ctx.t('nav.download')} JSON`,
      visible: Boolean(ctx.selectedResult),
      onClick: () => {
        const result = ctx.selectedResult
        if (!result) return
        const payload = {
          tool: 'exposure-detect',
          version: '1.0',
          file: result.name,
          low: result.low,
          high: result.high,
          luma: result.luma,
          alphaSemantics: result.alphaSemantics,
          markers: { highlight: result.highlightMarker, shadow: result.shadowMarker },
          summary: {
            width: result.width,
            height: result.height,
            totalPixels: result.totalPixels,
            evaluatedPixels: result.evaluatedPixels,
            transparentPixels: result.transparentPixels,
            partialPixels: result.partialPixels,
            highlightPixels: result.highlightPixels,
            shadowPixels: result.shadowPixels,
            normalPixels: result.normalPixels,
            highlightRatio: result.highlightRatio,
            shadowRatio: result.shadowRatio,
          },
        }
        downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), 'exposure-report.json')
      },
    },
    {
      testId: 'exposure-download',
      label: ctx.t('nav.download'),
      visible: Boolean(ctx.selectedResult),
      onClick: () => {
        if (ctx.selectedResult) ctx.downloadResult(ctx.selectedResult)
      },
    },
  ],
}
