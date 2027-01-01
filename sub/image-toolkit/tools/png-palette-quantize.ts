import { processPngPaletteFile } from '../browser/png-palette-process'
import { MAX_TOOLKIT_FILE_BYTES } from '../browser/image-io'
import { configureSchema } from '../automation/schemas/png-palette-quantize'
import {
  DEFAULT_PALETTE_QUANTIZE_CONFIG,
  MAX_PALETTE_COLORS,
  MAX_PALETTE_EDGE,
  MAX_PALETTE_OPERATIONS,
  MAX_PALETTE_OUTPUT_BYTES,
  MAX_PALETTE_PIXELS,
  MIN_PALETTE_COLORS,
  normalizePaletteQuantizeConfig,
  PALETTE_QUANTIZE_SEMANTICS,
  type PaletteQuantizeConfig,
} from '../core/png-palette-quantize'
import { TOOLKIT_FORMATS } from './common'
import type { B14ToolSpec } from './types'

const transparencyKey = (mode: string): string => mode === 'binary' ? 'quant.binary' : mode === 'flatten' ? 'quant.flatten' : 'quant.keep'

export const spec: B14ToolSpec = {
  tool: 'png-palette-quantize',
  apiTool: 'png-palette-quantize',
  prefix: 'quant',
  apiPrefix: 'QUANT',
  picker: { mode: 'single' },
  preview: true,
  configureSchema,
  initialConfig: () => ({ ...DEFAULT_PALETTE_QUANTIZE_CONFIG }),
  normalizeConfig: (input, base) => normalizePaletteQuantizeConfig(input, base as PaletteQuantizeConfig),
  processFile: (entry, config, usedNames, context) =>
    processPngPaletteFile(entry.file, config, { id: entry.id, usedNames, isCancelled: context?.isCancelled }),
  capabilities: () => ({
    apiVersion: '1.0',
    tool: 'png-palette-quantize',
    input: {
      formats: TOOLKIT_FORMATS,
      maxFiles: 1,
      maxFileBytes: MAX_TOOLKIT_FILE_BYTES,
      maxPixels: MAX_PALETTE_PIXELS,
      maxEdge: MAX_PALETTE_EDGE,
    },
    output: {
      formats: ['image/png'],
      pngColorType: 3,
      bitDepth: 8,
      chunks: ['IHDR', 'PLTE', 'tRNS?', 'IDAT', 'IEND'],
      maxPixels: MAX_PALETTE_PIXELS,
      maxEdge: MAX_PALETTE_EDGE,
      maxOperations: MAX_PALETTE_OPERATIONS,
      maxOutputBytes: MAX_PALETTE_OUTPUT_BYTES,
    },
    defaults: { ...DEFAULT_PALETTE_QUANTIZE_CONFIG },
    colorsRange: [MIN_PALETTE_COLORS, MAX_PALETTE_COLORS],
    transparencyModes: ['keep', 'binary', 'flatten'],
    transparencySemantics: 'keep: RGBA palette + tRNS alpha per entry, alpha=0 normalized transparent black; binary: alpha<128 -> reserved transparent index 0 tRNS=0, alpha>=128 straight RGB opaque; flatten: straight RGBA composited over white opaque palette',
    lossy: true,
    worker: 'restricted cancellable module worker (terminated on success/error/cancel/timeout)',
    semantics: PALETTE_QUANTIZE_SEMANTICS,
    notice: 'Real indexed-color PNG (color type 3, PLTE/tRNS) with selectable palette colors and transparency strategy plus lossy preview; not color levels or palette extraction.',
  }),
  result: {
    dimensions: true,
    summary: ({ result, t }) => {
      const report = result.quant
      if (!report) return `${result.width}×${result.height} px`
      return t('quant.summary', {
        entries: report.paletteEntries,
        transparency: t(transparencyKey(report.transparency)),
        width: report.width,
        height: report.height,
      })
    },
    extras: [
      {
        tag: 'p',
        testId: 'quant-lossy',
        className: 'tk-muted',
        text: ({ result, t }) => {
          const report = result.quant
          if (!report) return ''
          return t('quant.lossy', { mean: report.meanAbsError, max: report.maxAbsError })
        },
        visible: ({ result }) => Boolean(result.quant),
      },
    ],
  },
}
