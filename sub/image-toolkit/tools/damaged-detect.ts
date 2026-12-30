import { processDamagedDetectFiles } from '../browser/damaged-detect-process'
import { downloadBlob, formatBytes, MAX_TOOLKIT_FILES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/damaged-detect'
import { normalizeEmptyConfig } from './common'
import {
  DAMAGE_DECODABLE_FORMATS,
  DAMAGE_HEAD_BYTES,
  MAX_DAMAGE_EDGE,
  MAX_DAMAGE_FILE_BYTES,
  MAX_DAMAGE_FILES,
  MAX_DAMAGE_PIXELS,
  MAX_DAMAGE_TOTAL_BYTES,
  type DamageFileResult,
} from '../core/damaged-detect'
import type { B14ToolSpec } from './types'

function statusKey(status: DamageFileResult['status']): string {
  return `damage.status.${status}`
}

export const spec: B14ToolSpec = {
  tool: 'damaged-detect',
  apiTool: 'damaged-detect',
  prefix: 'damage',
  apiPrefix: 'DAMAGE',
  picker: { mode: 'append', maxFiles: MAX_DAMAGE_FILES, accept: '', validate: () => true },
  preview: false,
  configureSchema,
  initialConfig: () => ({}),
  normalizeConfig: (input) => normalizeEmptyConfig(input),
  processFile: (entry, config, usedNames, context) =>
    processDamagedDetectFiles([entry.file], config, { id: entry.id, usedNames, ids: [entry.id], isCancelled: context?.isCancelled }),
  processEntries: (entries, config, usedNames, context) =>
    processDamagedDetectFiles(
      entries.map((entry) => entry.file),
      config,
      { id: entries[0]?.id ?? 'damage', usedNames, ids: entries.map((entry) => entry.id), isCancelled: context.isCancelled },
    ).then((result) => [result]),
  minFiles: 1,
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'damaged-detect',
    readOnly: true,
    input: {
      formats: ['PNG', 'JPEG', 'GIF', 'WebP', 'BMP', 'TIFF', 'ICO', 'AVIF', 'HEIF', 'SVG/HTML blocked'],
      decodableFormats: DAMAGE_DECODABLE_FORMATS.map((format) => format.toUpperCase()),
      recognizedNoDecodeFormats: ['TIFF', 'ICO', 'AVIF', 'HEIF'],
      maxFiles: Math.min(MAX_DAMAGE_FILES, MAX_TOOLKIT_FILES),
      maxFileBytes: MAX_DAMAGE_FILE_BYTES,
      maxTotalBytes: MAX_DAMAGE_TOTAL_BYTES,
      maxPixels: MAX_DAMAGE_PIXELS,
      maxEdge: MAX_DAMAGE_EDGE,
      headerReadBytes: DAMAGE_HEAD_BYTES,
    },
    output: { formats: ['application/json', 'text/csv'] },
    decoder: 'browser-createImageBitmap',
    boundedHeaderDimensionsRequired: true,
    probedFormats: ['PNG', 'JPEG', 'GIF', 'WebP', 'BMP'],
    safeMimeFromSignature: true,
    decodeScope: 'first/default frame only; no whole-file integrity or security proof',
    blockedActiveMarkup: true,
    executesFiles: false,
    modifiesSources: false,
    statuses: ['ok', 'unsupported', 'unrecognized', 'failed', 'uncertain', 'limited'],
    notice: 'Actual local browser decode only after bounded in-limit header dimensions and a passing format probe; success does not prove lossless, whole-file integrity or safety.',
  }),
  result: {
    dimensions: false,
    summary: ({ result, t }) => {
      const damaged = result.damaged
      return damaged
        ? t('damage.summary', {
            files: damaged.summary.totalFiles,
            ok: damaged.summary.ok,
            failed: damaged.summary.failed,
            unsupported: damaged.summary.unsupported,
            unrecognized: damaged.summary.unrecognized,
            uncertain: damaged.summary.uncertain,
            limited: damaged.summary.limited,
          })
        : ''
    },
    extras: [
      {
        tag: 'pre',
        testId: 'damage-files',
        className: 'tk-mono tk-i43',
        text: ({ result, t }) =>
          (result.damaged?.files ?? [])
            .map((file) => {
              const dims = file.width && file.height ? ` · ${file.width}×${file.height}` : ''
              const size = ` · ${formatBytes(file.bytes)}`
              return `${file.index}. ${t(statusKey(file.status))} · ${file.name}${size}${dims}\n   ${file.reason}${file.error ? ` · ${file.error}` : ''}`
            })
            .join('\n'),
        visible: ({ result }) => (result.damaged?.files ?? []).length > 0,
      },
    ],
  },
  actions: (ctx) => [
    {
      testId: 'damage-download-json',
      label: ctx.t('sizeReport.exportJson'),
      visible: Boolean(ctx.selectedResult),
      onClick: () => {
        if (ctx.selectedResult) ctx.downloadResult(ctx.selectedResult)
      },
    },
    {
      testId: 'damage-download-csv',
      label: ctx.t('sizeReport.exportCsv'),
      visible: Boolean(ctx.selectedResult),
      onClick: () => {
        const result = ctx.selectedResult
        if (result?.csvBlob && result.csvName) downloadBlob(result.csvBlob, result.csvName)
      },
    },
  ],
}
