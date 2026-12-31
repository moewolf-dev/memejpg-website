import { processMultipageTiffFiles } from '../browser/multipage-tiff-process'
import { MAX_TOOLKIT_FILE_BYTES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/multipage-tiff'
import {
  MAX_TIFF_EDGE,
  MAX_TIFF_OPERATIONS,
  MAX_TIFF_OUTPUT_BYTES,
  MAX_TIFF_PAGE_PIXELS,
  MAX_TIFF_PAGES,
  MAX_TIFF_TOTAL_PIXELS,
  TIFF_SEMANTICS,
} from '../core/multipage-tiff'
import { normalizeEmptyConfig } from './common'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'multipage-tiff',
  apiTool: 'multipage-tiff',
  prefix: 'tiff',
  apiPrefix: 'TIFF',
  picker: { mode: 'append', maxFiles: MAX_TIFF_PAGES },
  minFiles: 1,
  preview: false,
  configureSchema,
  initialConfig: () => ({}),
  normalizeConfig: (input) => normalizeEmptyConfig(input),
  processFile: (entry, config, usedNames, context) =>
    processMultipageTiffFiles([entry.file], config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  processEntries: (entries, config, usedNames, context) =>
    processMultipageTiffFiles(entries.map((entry) => entry.file), config, {
      id: entries[0]?.id ?? 'multipage-tiff',
      usedNames,
      isCancelled: context.isCancelled,
    }).then((result) => [result]),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'multipage-tiff',
    input: {
      formats: ['PNG', 'JPEG', 'WebP', 'GIF', 'AVIF', 'BMP'],
      maxFiles: MAX_TIFF_PAGES,
      minFiles: 1,
      maxFileBytes: MAX_TOOLKIT_FILE_BYTES,
      maxPixelsPerPage: MAX_TIFF_PAGE_PIXELS,
      maxEdge: MAX_TIFF_EDGE,
      pageOrder: 'picker selection order',
    },
    output: {
      formats: ['image/tiff'],
      mime: 'image/tiff',
      maxPages: MAX_TIFF_PAGES,
      maxTotalPixels: MAX_TIFF_TOTAL_PIXELS,
      maxOutputBytes: MAX_TIFF_OUTPUT_BYTES,
      maxOperations: MAX_TIFF_OPERATIONS,
    },
    byteOrder: 'little-endian',
    compression: 'none',
    photometricInterpretation: 'RGB',
    samplesPerPixel: 4,
    bitsPerSample: [8, 8, 8, 8],
    extraSamples: '2 (unassociated alpha)',
    ifdChain: 'classic TIFF real next-IFD offsets ending in 0, one IFD per selected page in order',
    semantics: TIFF_SEMANTICS,
    notice: 'Ordered local images merge into one uncompressed classic multipage TIFF with a real IFD chain; RGBA pixels including alpha are preserved byte-for-byte; no TIFF compression, split or external library.',
  }),
  result: {
    dimensions: false,
    summary: ({ result, t }) => {
      const report = result.tiff
      if (!report) return `${result.width}×${result.height} px`
      const first = report.pages[0]
      return t('multipageTiff.summary', {
        pages: report.totalPages,
        width: first?.width ?? 0,
        height: first?.height ?? 0,
      })
    },
    extras: [
      {
        tag: 'pre',
        testId: 'tiff-report',
        className: 'tk-mono tk-i43',
        text: ({ result }) => {
          const report = result.tiff
          if (!report) return ''
          return report.pages
            .map((page) => `${page.index}. ${page.width}×${page.height} · IFD ${page.ifdOffset} → ${page.nextIfdOffset} · ${page.pixelBytes} B`)
            .join('\n')
        },
        visible: ({ result }) => Boolean(result.tiff),
      },
    ],
  },
}
