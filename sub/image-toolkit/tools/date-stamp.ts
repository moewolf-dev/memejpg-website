import { processDateStampFile, isJpegFile } from '../browser/date-stamp-process'
import { buildZipBlob, datedName, downloadBlob, MAX_TOOLKIT_FILES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/date-stamp'
import {
  DATESTAMP_SEMANTICS,
  DEFAULT_DATESTAMP_CONFIG,
  MAX_DATESTAMP_EDGE,
  MAX_DATESTAMP_FONT,
  MAX_DATESTAMP_INPUT_BYTES,
  MAX_DATESTAMP_OPACITY,
  MAX_DATESTAMP_OUTPUT_BYTES,
  MAX_DATESTAMP_PIXELS,
  MAX_DATESTAMP_QUALITY,
  MIN_DATESTAMP_FONT,
  MIN_DATESTAMP_OPACITY,
  MIN_DATESTAMP_QUALITY,
  normalizeDateStampConfig,
  type DateStampConfig,
} from '../core/date-stamp'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'date-stamp',
  apiTool: 'date-stamp',
  prefix: 'datestamp',
  apiPrefix: 'DATESTAMP',
  picker: { mode: 'append', maxFiles: MAX_TOOLKIT_FILES, accept: 'image/jpeg,.jpg,.jpeg', validate: isJpegFile },
  preview: true,
  configureSchema,
  initialConfig: () => ({
    position: DEFAULT_DATESTAMP_CONFIG.position,
    fontSize: DEFAULT_DATESTAMP_CONFIG.fontSize,
    color: DEFAULT_DATESTAMP_CONFIG.color,
    opacity: DEFAULT_DATESTAMP_CONFIG.opacity,
    quality: DEFAULT_DATESTAMP_CONFIG.quality,
    manualDate: DEFAULT_DATESTAMP_CONFIG.manualDate,
    confirmManualDate: DEFAULT_DATESTAMP_CONFIG.confirmManualDate,
  }),
  normalizeConfig: (input, base) => normalizeDateStampConfig(input, base as DateStampConfig),
  processFile: (entry, config, usedNames, context) =>
    processDateStampFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'date-stamp',
    input: {
      formats: ['JPEG'],
      maxFiles: MAX_TOOLKIT_FILES,
      maxFileBytes: MAX_DATESTAMP_INPUT_BYTES,
      maxEdge: MAX_DATESTAMP_EDGE,
      maxPixels: MAX_DATESTAMP_PIXELS,
      dateSource: 'EXIF DateTimeOriginal (strict calendar validation); explicit manualDate + confirmManualDate fallback only',
    },
    output: {
      formats: ['image/jpeg', 'application/zip'],
      mime: 'image/jpeg',
      maxOutputBytes: MAX_DATESTAMP_OUTPUT_BYTES,
      metadataRemoved: true,
    },
    defaults: { ...DEFAULT_DATESTAMP_CONFIG },
    ranges: {
      fontSize: [MIN_DATESTAMP_FONT, MAX_DATESTAMP_FONT],
      opacity: [MIN_DATESTAMP_OPACITY, MAX_DATESTAMP_OPACITY],
      quality: [MIN_DATESTAMP_QUALITY, MAX_DATESTAMP_QUALITY],
    },
    worker: 'restricted cancellable module worker (terminated on success/error/cancel/timeout)',
    semantics: DATESTAMP_SEMANTICS,
    notice: 'Stamps each photo with its real EXIF DateTimeOriginal date (or an explicitly confirmed manual fallback), applies orientation, strips all metadata and re-encodes JPEG; not a generic text watermark or rename.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.dateStamp
      if (!report) return `${result.width}×${result.height} px`
      return t('dstamp.summary', {
        date: report.shownDate,
        source: report.dateSource,
        width: report.outputWidth,
        height: report.outputHeight,
      })
    },
    extras: [
      {
        tag: 'p',
        testId: 'datestamp-details',
        className: 'tk-muted',
        text: ({ result, t }) => {
          const report = result.dateStamp
          if (!report) return ''
          return t('dstamp.status', {
            orientation: report.orientation,
            bbox: `${report.bbox.x},${report.bbox.y} ${report.bbox.width}×${report.bbox.height}`,
            changed: report.changedPixels,
            bytes: report.outputBytes,
          })
        },
        visible: ({ result }) => Boolean(result.dateStamp),
      },
    ],
  },
  actions: (ctx) => [
    {
      testId: 'datestamp-download',
      label: ctx.t('nav.download'),
      visible: Boolean(ctx.selectedResult),
      onClick: () => {
        if (ctx.selectedResult) ctx.downloadResult(ctx.selectedResult)
      },
    },
    {
      testId: 'datestamp-download-zip',
      label: ctx.t('imageToolkit.downloadZip'),
      visible: ctx.results.length > 0,
      onClick: () => {
        void (async () => {
          const blob = await buildZipBlob(ctx.results.map((result) => ({ name: result.name, blob: result.blob })))
          downloadBlob(blob, datedName('memejpg-date-stamp', 'zip'))
        })()
      },
    },
  ],
}
