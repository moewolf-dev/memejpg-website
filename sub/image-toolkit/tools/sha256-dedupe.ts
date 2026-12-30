import { MAX_DEDUPE_FILE_BYTES, MAX_DEDUPE_FILES, MAX_DEDUPE_TOTAL_BYTES } from '../core/sha256-dedupe'
import { processSha256DedupeFiles } from '../browser/sha256-dedupe-process'
import { downloadBlob, formatBytes, MAX_TOOLKIT_FILES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/sha256-dedupe'
import { normalizeEmptyConfig } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'sha256-dedupe',
  apiTool: 'sha256-dedupe',
  prefix: 'dedupe',
  apiPrefix: 'SHA256',
  picker: { mode: 'append', maxFiles: MAX_TOOLKIT_FILES },
  configureSchema,
  initialConfig: () => ({}),
  normalizeConfig: (input) => normalizeEmptyConfig(input),
  processFile: (entry, config, usedNames, context) => processSha256DedupeFiles([entry.file], config, { id: entry.id, usedNames, ids: [entry.id], isCancelled: context?.isCancelled }),
  processEntries: (entries, config, usedNames, context) => processSha256DedupeFiles(entries.map((entry) => entry.file), config, { id: entries[0]?.id ?? 'dedupe', usedNames, ids: entries.map((entry) => entry.id), isCancelled: context.isCancelled }).then((result) => [result]),
  minFiles: 1,
  capabilities: () => ({ apiVersion: '1.0', tool: 'sha256-dedupe', input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: MAX_DEDUPE_FILES, maxFileBytes: MAX_DEDUPE_FILE_BYTES, maxTotalBytes: MAX_DEDUPE_TOTAL_BYTES }, output: { formats: ['application/json', 'text/csv'] }, algorithm: 'SHA-256', byteEquality: 'chunked-exact-bytes', modifiesSources: false }),
  result: {
    dimensions: false,
    summary: ({ result, t }) => {
      const dedupe = result.dedupe
      return dedupe ? t('dedupe.summary', { files: dedupe.summary.totalFiles, groups: dedupe.summary.duplicateGroups, saved: formatBytes(dedupe.summary.savedBytes) }) : ''
    },
    extras: [
      {
        tag: 'pre',
        testId: 'dedupe-groups',
        className: 'tk-mono tk-i43',
        text: ({ result }) => (result.dedupe?.duplicateGroups ?? []).map((group) => `${group.groupId} × ${group.count} · ${formatBytes(group.bytes)} · −${formatBytes(group.savedBytes)} · ${group.sha256}\n${group.members.map((member) => member.name).join(' · ')}`).join('\n\n'),
        visible: ({ result }) => (result.dedupe?.duplicateGroups ?? []).length > 0,
      },
    ],
  },
  actions: (ctx) => [
    {
      testId: 'dedupe-download-json',
      label: ctx.t('sizeReport.exportJson'),
      visible: Boolean(ctx.selectedResult),
      onClick: () => {
        if (ctx.selectedResult) ctx.downloadResult(ctx.selectedResult)
      },
    },
    {
      testId: 'dedupe-download-csv',
      label: ctx.t('sizeReport.exportCsv'),
      visible: Boolean(ctx.selectedResult),
      onClick: () => {
        const result = ctx.selectedResult
        if (result?.csvBlob && result.csvName) downloadBlob(result.csvBlob, result.csvName)
      },
    },
  ],
}
