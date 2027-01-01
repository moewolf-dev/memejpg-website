import { processTiffSplitFile } from '../browser/tiff-split-process'
import { MAX_TOOLKIT_FILE_BYTES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/tiff-split'
import {
  MAX_TIFF_SPLIT_EDGE,
  MAX_TIFF_SPLIT_INPUT_BYTES,
  MAX_TIFF_SPLIT_OPERATIONS,
  MAX_TIFF_SPLIT_OUTPUT_BYTES,
  MAX_TIFF_SPLIT_PAGE_PIXELS,
  MAX_TIFF_SPLIT_PAGES,
  MAX_TIFF_SPLIT_TOTAL_PIXELS,
  TIFF_SPLIT_SEMANTICS,
} from '../core/tiff-split'
import { normalizeEmptyConfig } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'tiff-split',
  apiTool: 'tiff-split',
  prefix: 'tiffsplit',
  apiPrefix: 'TIFFSPLIT',
  picker: { mode: 'single' },
  preview: false,
  configureSchema,
  initialConfig: () => ({}),
  normalizeConfig: (input) => normalizeEmptyConfig(input),
  processFile: (entry, config, usedNames, context) =>
    processTiffSplitFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'tiff-split',
    input: {
      formats: ['TIFF'],
      maxFiles: 1,
      maxFileBytes: Math.min(MAX_TOOLKIT_FILE_BYTES, MAX_TIFF_SPLIT_INPUT_BYTES),
      maxEdge: MAX_TIFF_SPLIT_EDGE,
      maxPages: MAX_TIFF_SPLIT_PAGES,
      maxPagePixels: MAX_TIFF_SPLIT_PAGE_PIXELS,
      maxTotalPixels: MAX_TIFF_SPLIT_TOTAL_PIXELS,
    },
    output: {
      formats: ['application/zip', 'image/png', 'application/json'],
      maxOutputBytes: MAX_TIFF_SPLIT_OUTPUT_BYTES,
      maxOperations: MAX_TIFF_SPLIT_OPERATIONS,
      naming: 'page-01.png, page-02.png ...; tiff-split-errors.json only when some page fails',
    },
    support: {
      byteOrder: ['little-endian II', 'big-endian MM'],
      magic: 42,
      compression: 1,
      photometric: 2,
      samplesPerPixel: [3, 4],
      bitsPerSample: [8],
      planarConfiguration: 1,
      extraSamples: 'absent/0/2 unassociated alpha copied straight (alpha=0 clears hidden RGB); 1 associated alpha un-premultiplied',
      strips: 'one or more strips, exact expected row bytes per strip, full coverage, no overlap',
      rejected: 'BigTIFF, compression, planar-separated, CMYK/palette/grayscale, 16-bit, IFD cycles, out-of-bounds offsets, overlapping/wrong-length strips',
    },
    perPageErrors: 'failed pages are listed in the result report and tiff-split-errors.json; if every page fails the job fails with the page error; partial success is never reported as all pages ok',
    semantics: TIFF_SPLIT_SEMANTICS,
    notice: 'Splits B31 uncompressed classic multi-page TIFF and standard 8-bit RGB/RGBA strips into deterministic page-NN.png ZIP entries; strict limits/offsets/IFD loop checks and explicit per-page errors; unsupported compression/features are rejected, not faked.',
  }),
  result: {
    dimensions: false,
    summary: ({ result, t }) => {
      const report = result.tiffSplit
      if (!report) return ''
      return t('tiffSplit.summary', { total: report.totalPages, ok: report.successPages, failed: report.failedPages })
    },
    extras: [
      {
        tag: 'pre',
        testId: 'tiffsplit-report',
        className: 'tk-mono tk-i43',
        text: ({ result }) => {
          const report = result.tiffSplit
          if (!report) return ''
          return report.pages
            .map((page) => page.status === 'ok'
              ? `${page.index}. ${page.file} · ${page.width}×${page.height} · ${page.bytes} B`
              : `${page.index}. failed · ${page.error?.code} · ${page.error?.message}`)
            .join('\n')
        },
        visible: ({ result }) => Boolean(result.tiffSplit),
      },
    ],
  },
}
