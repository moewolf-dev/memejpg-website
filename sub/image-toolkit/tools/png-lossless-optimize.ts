import { processPngLosslessOptimizeFile } from '../browser/png-lossless-optimize-process'
import { configureSchema } from '../automation/schemas/png-lossless-optimize'
import {
  MAX_PNGOPT_DECOMPRESSED_BYTES,
  MAX_PNGOPT_EDGE,
  MAX_PNGOPT_INPUT_BYTES,
  MAX_PNGOPT_OPERATIONS,
  MAX_PNGOPT_OUTPUT_BYTES,
  MAX_PNGOPT_PIXELS,
  PNG_LOSSLESS_OPTIMIZE_SEMANTICS,
} from '../core/png-lossless-optimize'
import { normalizeEmptyConfig } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'png-lossless-optimize',
  apiTool: 'png-lossless-optimize',
  prefix: 'pngopt',
  apiPrefix: 'PNGOPT',
  picker: { mode: 'single', accept: 'image/png,.png' },
  preview: true,
  configureSchema,
  initialConfig: () => ({}),
  normalizeConfig: (input) => normalizeEmptyConfig(input),
  processFile: (entry, config, usedNames, context) =>
    processPngLosslessOptimizeFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'png-lossless-optimize',
    input: {
      formats: ['PNG'],
      maxFiles: 1,
      maxFileBytes: MAX_PNGOPT_INPUT_BYTES,
      maxPixels: MAX_PNGOPT_PIXELS,
      maxEdge: MAX_PNGOPT_EDGE,
    },
    output: {
      formats: ['image/png'],
      pngColorType: [2, 6],
      bitDepth: 8,
      maxPixels: MAX_PNGOPT_PIXELS,
      maxEdge: MAX_PNGOPT_EDGE,
      maxDecompressedBytes: MAX_PNGOPT_DECOMPRESSED_BYTES,
      maxOperations: MAX_PNGOPT_OPERATIONS,
      maxOutputBytes: MAX_PNGOPT_OUTPUT_BYTES,
    },
    support: {
      colorTypes: ['2 (RGB)', '6 (RGBA)'],
      bitDepth: 8,
      interlace: 'non-interlaced only',
      staticOnly: true,
      rejected: ['APNG acTL/fcTL/fdAT', 'indexed/grayscale/16-bit/interlaced', 'unknown critical chunks', 'invalid chunk order/length/CRC/zlib header/Adler-32'],
      metadata: 'all non-IDAT chunks preserved byte-for-byte; privacy reminder: metadata is not stripped',
    },
    worker: 'restricted cancellable module worker (terminated on success/error/cancel/timeout)',
    semantics: PNG_LOSSLESS_OPTIMIZE_SEMANTICS,
    notice: 'True lossless optimization for static non-interlaced 8-bit RGB/RGBA PNG: strict validation, all five filters unfiltered and re-selected, bounded zlib recompression, exact original bytes returned when not smaller; color chunks and metadata preserved (privacy reminder: strip metadata if needed). Not Canvas re-encoding and not palette quantization.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.pngOptimize
      if (!report) return `${result.width}×${result.height} px`
      return t('pngopt.summary', {
        width: report.width,
        height: report.height,
        saved: Math.max(0, report.inputBytes - report.outputBytes),
        state: t(report.optimized ? 'pngopt.optimized' : 'pngopt.original'),
      })
    },
    extras: [
      {
        tag: 'p',
        testId: 'pngopt-status',
        className: 'tk-muted',
        text: ({ result, t }) => {
          const report = result.pngOptimize
          if (!report) return ''
          return t('pngopt.status', {
            input: report.inputBytes,
            output: report.outputBytes,
            filters: report.originalFilters.join(','),
            strategy: report.filterStrategy,
          })
        },
        visible: ({ result }) => Boolean(result.pngOptimize),
      },
    ],
  },
}
