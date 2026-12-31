import { processResponsivePackFile } from '../browser/responsive-pack-process'
import { downloadBlob, MAX_TOOLKIT_FILE_BYTES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/responsive-pack'
import {
  DEFAULT_RESPONSIVE_CONFIG,
  MAX_RESP_OPERATIONS,
  MAX_RESP_OUTPUT_BYTES,
  MAX_RESP_SOURCE_EDGE,
  MAX_RESP_SOURCE_PIXELS,
  MAX_RESP_TOTAL_OUTPUT_PIXELS,
  MAX_RESP_WIDTH,
  MAX_RESP_WIDTH_COUNT,
  normalizeResponsiveConfig,
  RESPONSIVE_FORMATS,
  RESPONSIVE_SEMANTICS,
  type ResponsiveConfig,
} from '../core/responsive-pack'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'responsive-pack',
  apiTool: 'responsive-pack',
  prefix: 'resp',
  apiPrefix: 'RESP',
  picker: { mode: 'single' },
  preview: false,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_RESPONSIVE_CONFIG, widths: [...DEFAULT_RESPONSIVE_CONFIG.widths] }),
  normalizeConfig: (input, base) => normalizeResponsiveConfig(input, base as ResponsiveConfig),
  processFile: (entry, config, usedNames, context) =>
    processResponsivePackFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'responsive-pack',
    input: {
      formats: TOOLKIT_FORMATS,
      maxFiles: 1,
      maxFileBytes: MAX_TOOLKIT_FILE_BYTES,
      maxPixels: MAX_RESP_SOURCE_PIXELS,
      maxEdge: MAX_RESP_SOURCE_EDGE,
    },
    output: {
      formats: ['application/zip', 'text/html'],
      imageFormats: RESPONSIVE_FORMATS,
      maxWidthCount: MAX_RESP_WIDTH_COUNT,
      maxWidth: MAX_RESP_WIDTH,
      maxTotalPixels: MAX_RESP_TOTAL_OUTPUT_PIXELS,
      maxOutputBytes: MAX_RESP_OUTPUT_BYTES,
      maxOperations: MAX_RESP_OPERATIONS,
    },
    defaults: { ...DEFAULT_RESPONSIVE_CONFIG, widths: [...DEFAULT_RESPONSIVE_CONFIG.widths] },
    noUpscale: true,
    mimeValidation: 'magic-bytes',
    filenameSanitization: 'relative [A-Za-z0-9_-] stem; filenames are escaped in HTML',
    zipContents: 'encoded images + responsive HTML',
    semantics: RESPONSIVE_SEMANTICS,
    notice: 'Single source to multiple downscaled widths; widths above source are skipped (never upscaled); encoded MIME verified from bytes; safe relative picture/srcset HTML; not a single-size resize.',
  }),
  result: {
    dimensions: false,
    summary: ({ result, t }) => {
      const report = result.responsive
      if (!report || report.files.length === 0) return ''
      return t('responsive.summary', {
        count: report.files.length,
        min: report.files[0].width,
        max: report.files[report.files.length - 1].width,
        format: report.format.toUpperCase(),
      })
    },
    extras: [
      {
        tag: 'pre',
        testId: 'resp-html',
        className: 'tk-mono tk-i43',
        text: ({ result }) => result.responsive?.html ?? '',
        visible: ({ result }) => Boolean(result.responsive?.html),
      },
      {
        tag: 'p',
        testId: 'resp-skipped',
        className: 'tk-muted',
        text: ({ result, t }) => t('responsive.skipped', { widths: (result.responsive?.skippedWidths ?? []).join(', ') }),
        visible: ({ result }) => (result.responsive?.skippedWidths.length ?? 0) > 0,
      },
    ],
  },
  actions: (ctx) => [
    {
      testId: 'resp-download-zip',
      label: ctx.t('responsive.downloadZip'),
      visible: Boolean(ctx.selectedResult),
      onClick: () => {
        if (ctx.selectedResult) ctx.downloadResult(ctx.selectedResult)
      },
    },
    {
      testId: 'resp-download-html',
      label: ctx.t('responsive.downloadHtml'),
      visible: Boolean(ctx.selectedResult),
      onClick: () => {
        const result = ctx.selectedResult
        if (result?.reportBlob && result.reportName) downloadBlob(result.reportBlob, result.reportName)
      },
    },
  ],
}
