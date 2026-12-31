import { processPhashGroupFiles } from '../browser/phash-group-process'
import { downloadBlob } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/phash-group'
import {
  DEFAULT_PHASH_CONFIG,
  MAX_PHASH_EDGE,
  MAX_PHASH_FILE_BYTES,
  MAX_PHASH_FILES,
  MAX_PHASH_OPERATIONS,
  MAX_PHASH_PIXELS,
  MAX_PHASH_TOTAL_BYTES,
  MAX_PHASH_TOTAL_PIXELS,
  PHASH_BITS_OPTIONS,
  PHASH_NOTICE,
  PHASH_SEMANTICS,
  normalizePhashConfig,
  type PhashConfig,
} from '../core/phash-group'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'phash-group',
  apiTool: 'phash-group',
  prefix: 'phash',
  apiPrefix: 'PHASH',
  picker: { mode: 'append', maxFiles: MAX_PHASH_FILES },
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_PHASH_CONFIG }),
  normalizeConfig: (input, base) => normalizePhashConfig(input, base as PhashConfig),
  processFile: (entry, config, usedNames, context) =>
    processPhashGroupFiles([entry.file], config, { id: entry.id, usedNames, ids: [entry.id], isCancelled: context?.isCancelled }),
  processEntries: (entries, config, usedNames, context) =>
    processPhashGroupFiles(entries.map((entry) => entry.file), config, {
      id: entries[0]?.id ?? 'phash-group',
      usedNames,
      ids: entries.map((entry) => entry.id),
      isCancelled: context.isCancelled,
    }).then((result) => [result]),
  minFiles: 1,
  capabilities: (config) => {
    const current = normalizePhashConfig(config).config
    return {
      apiVersion: '1.0',
      tool: 'phash-group',
      input: {
        formats: TOOLKIT_FORMATS,
        maxFiles: MAX_PHASH_FILES,
        maxFileBytes: MAX_PHASH_FILE_BYTES,
        maxTotalBytes: MAX_PHASH_TOTAL_BYTES,
        maxPixels: MAX_PHASH_PIXELS,
        maxEdge: MAX_PHASH_EDGE,
        maxTotalPixels: MAX_PHASH_TOTAL_PIXELS,
      },
      output: {
        formats: ['application/json'],
        maxOperations: MAX_PHASH_OPERATIONS,
      },
      algorithm: 'block-mean-hash',
      distance: 'hamming',
      bitsOptions: PHASH_BITS_OPTIONS,
      defaults: { ...DEFAULT_PHASH_CONFIG },
      current,
      thresholdRange: [0, current.bits * current.bits],
      modifiesSources: false,
      deletesFiles: false,
      byteEquality: false,
      semantics: PHASH_SEMANTICS,
      notice: PHASH_NOTICE,
    }
  },
  result: {
    dimensions: false,
    summary: ({ result, t }) => {
      const report = result.phash
      if (!report) return ''
      return t('phash.summary', {
        files: report.summary.totalFiles,
        groups: report.summary.groups,
        threshold: report.threshold,
      })
    },
    extras: [
      {
        tag: 'pre',
        testId: 'phash-groups',
        className: 'tk-mono tk-i43',
        text: ({ result, t }) =>
          (result.phash?.groups ?? [])
            .map((group) => {
              const title = t('phash.groupLine', { group: group.groupId, count: group.size, diameter: group.diameter })
              const chain = group.isChain ? ` · ${t('phash.chainMark')}` : ''
              const members = group.members.map((member) => `#${member.index} ${member.name} ${member.hash}`).join(' · ')
              const path = group.chainExample ? ` · ${group.chainExample.path.join('→')} (${group.chainExample.edgeDistances.join('+')}; endpoints ${group.chainExample.endpointDistance})` : ''
              return `${title}${chain}${path}\n${members}`
            })
            .join('\n\n'),
        visible: ({ result }) => (result.phash?.groups ?? []).length > 0,
      },
      {
        tag: 'p',
        testId: 'phash-notice',
        className: 'tk-muted',
        text: ({ t }) => t('phash.notice'),
      },
    ],
  },
  actions: (ctx) => [
    {
      testId: 'phash-download-json',
      label: ctx.t('sizeReport.exportJson'),
      visible: Boolean(ctx.selectedResult),
      onClick: () => {
        const result = ctx.selectedResult
        if (result) downloadBlob(result.blob, result.name)
      },
    },
  ],
}
