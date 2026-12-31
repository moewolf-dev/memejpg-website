import { processImagesToPdfFiles } from '../browser/images-to-pdf-process'
import { MAX_TOOLKIT_FILE_BYTES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/images-to-pdf'
import {
  DEFAULT_PDF_CONFIG,
  MAX_PDF_EDGE,
  MAX_PDF_OPERATIONS,
  MAX_PDF_OUTPUT_BYTES,
  MAX_PDF_PAGE_PIXELS,
  MAX_PDF_PAGES,
  MAX_PDF_TOTAL_PIXELS,
  normalizePdfConfig,
  PDF_SEMANTICS,
  type PdfConfig,
} from '../core/images-to-pdf'
import type { B14ToolSpec } from './types'

export const spec: B14ToolSpec = {
  tool: 'images-to-pdf',
  apiTool: 'images-to-pdf',
  prefix: 'pdf',
  apiPrefix: 'PDF',
  picker: { mode: 'append', maxFiles: MAX_PDF_PAGES },
  minFiles: 1,
  preview: false,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_PDF_CONFIG }),
  normalizeConfig: (input, base) => normalizePdfConfig(input, base as PdfConfig),
  processFile: (entry, config, usedNames, context) =>
    processImagesToPdfFiles([entry.file], config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  processEntries: (entries, config, usedNames, context) =>
    processImagesToPdfFiles(entries.map((entry) => entry.file), config, {
      id: entries[0]?.id ?? 'images-to-pdf',
      usedNames,
      isCancelled: context.isCancelled,
    }).then((result) => [result]),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'images-to-pdf',
    input: {
      formats: ['PNG', 'JPEG', 'WebP', 'GIF', 'AVIF', 'BMP'],
      maxFiles: MAX_PDF_PAGES,
      minFiles: 1,
      maxFileBytes: MAX_TOOLKIT_FILE_BYTES,
      maxPixelsPerPage: MAX_PDF_PAGE_PIXELS,
      maxEdge: MAX_PDF_EDGE,
      pageOrder: 'picker selection order',
    },
    output: {
      formats: ['application/pdf'],
      mime: 'application/pdf',
      maxPages: MAX_PDF_PAGES,
      maxTotalPixels: MAX_PDF_TOTAL_PIXELS,
      maxOutputBytes: MAX_PDF_OUTPUT_BYTES,
      maxOperations: MAX_PDF_OPERATIONS,
    },
    pageSizesPt: { a4: [595.2756, 841.8898], letter: [612, 792] },
    orientations: ['portrait', 'landscape'],
    marginsMm: [0, 50],
    qualityRange: [0.5, 1],
    defaults: { ...DEFAULT_PDF_CONFIG },
    metadataStripping: 'decoded and re-encoded JPEG; APP1..APP13/APP15/COM removed; no PDF Info, filenames, scripts, links or actions',
    transparency: 'straight RGBA composited over opaque white before JPEG encoding',
    semantics: PDF_SEMANTICS,
    notice: 'Real print layout PDF (A4/Letter, portrait/landscape, margins, centered aspect-fit, effective DPI, page order) with exact xref and embedded sanitized JPEG images; not a TIFF/multipage-format wrapper.',
  }),
  result: {
    dimensions: false,
    summary: ({ result, t }) => {
      const report = result.pdf
      if (!report) return ''
      return t('pdf.summary', {
        pages: report.totalPages,
        size: report.pageSize.toUpperCase(),
        orientation: report.orientation,
        margin: report.marginMm,
      })
    },
    extras: [
      {
        tag: 'pre',
        testId: 'pdf-report',
        className: 'tk-mono tk-i43',
        text: ({ result }) => {
          const report = result.pdf
          if (!report) return ''
          return report.pages
            .map((page) => `${page.index}. ${page.sourceWidth}×${page.sourceHeight} px · ${page.effectiveDpi} DPI · ${page.placedWidthPt.toFixed(1)}×${page.placedHeightPt.toFixed(1)} pt`)
            .join('\n')
        },
        visible: ({ result }) => Boolean(result.pdf),
      },
    ],
  },
}
