import { processThumbHashFile } from '../browser/thumbhash-process'
import { downloadBlob } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/thumbhash'
import {
  MAX_THUMBHASH_SOURCE_EDGE,
  MAX_THUMBHASH_SOURCE_PIXELS,
  THUMBHASH_PREVIEW_EDGE,
  THUMBHASH_SAMPLE_EDGE,
  THUMBHASH_SEMANTICS,
} from '../core/thumbhash'
import { TOOLKIT_FORMATS, normalizeEmptyConfig } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'thumbhash',
  apiTool: 'thumbhash',
  prefix: 'thumbhash',
  apiPrefix: 'THASH',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({}),
  normalizeConfig: (input) => normalizeEmptyConfig(input),
  processFile: (entry, config, usedNames, context) =>
    processThumbHashFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'thumbhash',
    input: {
      formats: TOOLKIT_FORMATS,
      maxFiles: 1,
      maxFileBytes: 64 * 1024 * 1024,
      maxEdge: MAX_THUMBHASH_SOURCE_EDGE,
      maxPixels: MAX_THUMBHASH_SOURCE_PIXELS,
    },
    output: {
      formats: ['image/png', 'text/plain', 'application/json'],
      maxEdge: THUMBHASH_PREVIEW_EDGE,
      sampleEdge: THUMBHASH_SAMPLE_EDGE,
      hashBytesRange: [5, 35],
    },
    alpha: 'included in average/LPQA/5x5 AC channel when average alpha < 1; straight alpha input',
    worker: 'restricted cancellable module worker (terminated on success/error/cancel/timeout)',
    semantics: THUMBHASH_SEMANTICS,
    notice: 'Official-compatible ThumbHash encoding and decoded placeholder preview with Base64/JSON/PNG downloads; not BlurHash and not a resized source image.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.thumbHash
      if (!report) return `${result.width}×${result.height} px`
      return t('thash.summary', {
        bytes: report.hashBytes,
        sampleWidth: report.sampleWidth,
        sampleHeight: report.sampleHeight,
        width: report.width,
        height: report.height,
      })
    },
    extras: [
      {
        tag: 'p',
        testId: 'thumbhash-details',
        className: 'tk-muted',
        text: ({ result, t }) => {
          const report = result.thumbHash
          if (!report) return ''
          return t('thash.status', {
            hashBytes: report.hashBytes,
            previewWidth: report.previewWidth,
            previewHeight: report.previewHeight,
            averageAlpha: report.average.a.toFixed(3),
          })
        },
        visible: ({ result }) => Boolean(result.thumbHash),
      },
      {
        tag: 'pre',
        testId: 'thumbhash-value',
        className: 'palette-code tk-mono',
        text: ({ result }) => result.thumbHash?.hashBase64 ?? '',
        visible: ({ result }) => Boolean(result.thumbHash),
      },
    ],
  },
  actions: ({ selectedResult, t, downloadResult }) => {
    const result = selectedResult
    return [
      {
        testId: 'thumbhash-download',
        label: t('thash.downloadPng'),
        visible: Boolean(result),
        onClick: () => {
          if (result) downloadResult(result)
        },
      },
      {
        testId: 'thumbhash-download-b64',
        label: t('thash.downloadB64'),
        visible: Boolean(result?.textBlob),
        onClick: () => {
          if (result?.textBlob && result.textName) downloadBlob(result.textBlob, result.textName)
        },
      },
      {
        testId: 'thumbhash-download-json',
        label: t('thash.downloadJson'),
        visible: Boolean(result?.reportBlob),
        onClick: () => {
          if (result?.reportBlob && result.reportName) downloadBlob(result.reportBlob, result.reportName)
        },
      },
    ]
  },
}
