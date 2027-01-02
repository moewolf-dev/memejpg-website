export type ToolkitTool = 'exif' | 'trim' | 'diff' | 'size' | 'slice' | 'color' | 'mosaic' | 'palette' | 'blur' | 'icc' | 'replace' | 'frames' | 'thumb' | 'hist' | 'watermark' | 'meta' | 'usm' | 'chroma' | 'rename' | 'longslice' | 'rgb' | 'magic' | 'flatten' | 'pixel' | 'crop' | 'threshold' | 'contrast' | 'copyright' | 'flip' | 'normal' | 'border' | 'duotone' | 'alpha' | 'correct' | 'pwa' | 'blank' | 'blend' | 'sprite' | 'focus' | 'pack' | 'expose' | 'scale' | 'merge' | 'rotate' | 'mask' | 'median' | 'alphamask' | 'histeq' | 'emboss' | 'cc' | 'dither' | 'clahe' | 'sha256' | 'polar' | 'cmyk' | 'damage' | 'levels' | 'defringe' | 'match' | 'edge' | 'shadow' | 'ssim' | 'straighten' | 'maskcomp' | 'phash' | 'resp' | 'deskew' | 'posterize' | 'tiff' | 'oil' | 'reflect' | 'pdf' | 'feather' | 'adaptive' | 'tiffsplit' | 'motion' | 'sketch' | 'quant' | 'gifseq' | 'pgrid' | 'pngopt' | 'blurbg' | 'gauss' | 'gifedit' | 'trace' | 'thash' | 'svgraster' | 'svgopt' | 'datestamp'

type ToolkitErrorPrefix = 'EXIF' | 'TRIM' | 'DIFF' | 'SIZE' | 'SLICE' | 'COLOR' | 'MOSAIC' | 'PALETTE' | 'BLUR' | 'ICC' | 'REPLACE' | 'FRAMES' | 'THUMB' | 'HIST' | 'WATERMARK' | 'META' | 'USM' | 'CHROMA' | 'RENAME' | 'LONGSLICE' | 'RGB' | 'MAGIC' | 'FLATTEN' | 'PIXEL' | 'CROP' | 'THRESH' | 'CONTRAST' | 'COPYRIGHT' | 'FLIP' | 'NORMAL' | 'BORDER' | 'DUOTONE' | 'ALPHA' | 'CORRECT' | 'PWA' | 'BLANK' | 'BLEND' | 'SPRITE' | 'FOCUS' | 'PACK' | 'EXPOSE' | 'SCALE' | 'MERGE' | 'ROTATE' | 'MASK' | 'MEDIAN' | 'ALPHAMASK' | 'HISTEQ' | 'EMBOSS' | 'CC' | 'DITHER' | 'CLAHE' | 'SHA256' | 'POLAR' | 'CMYK' | 'DAMAGE' | 'LEVELS' | 'DEFRINGE' | 'MATCH' | 'EDGE' | 'SHADOW' | 'SSIM' | 'STRAIGHTEN' | 'MASKCOMP' | 'PHASH' | 'RESP' | 'DESKEW' | 'POSTERIZE' | 'TIFF' | 'OIL' | 'REFLECT' | 'PDF' | 'FEATHER' | 'ADAPTIVE' | 'TIFFSPLIT' | 'MOTION' | 'SKETCH' | 'QUANT' | 'GIFSEQ' | 'PGRID' | 'PNGOPT' | 'BLURBG' | 'GAUSS' | 'GIFEDIT' | 'TRACE' | 'THASH' | 'SVGRASTER' | 'SVGOPT' | 'DATESTAMP'
type ToolkitErrorSuffix = '1001' | '1002' | '1003' | '1004' | '1005' | '1006' | '1007' | '1008' | '1009' | '1010' | '1011' | '429' | '9001'
export type ToolkitErrorCode = `${ToolkitErrorPrefix}-${ToolkitErrorSuffix}`

export class ToolkitError extends Error {
  readonly code: ToolkitErrorCode

  constructor(code: ToolkitErrorCode, message: string) {
    super(message)
    this.name = 'ToolkitError'
    this.code = code
  }
}

export function errorMessageKey(code: string): string {
  if (code === 'SHA256-1002') return 'dedupe.error'
  switch (code.slice(code.indexOf('-') + 1)) {
    case '1002':
      return 'imageToolkit.error.noPixels'
    case '1003':
      return 'imageToolkit.error.unsupported'
    case '1004':
      return 'imageToolkit.error.tooLarge'
    case '1005':
      return 'imageToolkit.error.sizeMismatch'
    case '1006':
      return 'imageToolkit.error.emptyFiles'
    case '1007':
      return 'imageToolkit.error.noRegion'
    case '1008':
      return 'imageToolkit.error.missingInput'
    case '1009':
      return 'imageToolkit.error.outOfBounds'
    case '1010':
      return 'imageToolkit.error.invalidFrames'
    case '1011':
      return 'imageToolkit.error.invalidCalibration'
    case '429':
      return 'imageToolkit.error.busy'
    default:
      return 'imageToolkit.error.generic'
  }
}

export function asToolkitError(error: unknown, tool: ToolkitTool): ToolkitError {
  const prefix = tool.toUpperCase()
  if (error instanceof ToolkitError) {
    const suffix = error.code.slice(error.code.indexOf('-') + 1)
    return new ToolkitError(`${prefix}-${suffix}` as ToolkitErrorCode, error.message)
  }
  const message = error instanceof Error ? error.message : String(error)
  return new ToolkitError(`${prefix}-9001` as ToolkitErrorCode, message)
}

export function isImageToolkitErrorCode(code: unknown): code is ToolkitErrorCode {
  return typeof code === 'string' && /^(EXIF|TRIM|DIFF|SIZE|SLICE|COLOR|MOSAIC|PALETTE|BLUR|ICC|REPLACE|FRAMES|THUMB|HIST|WATERMARK|META|USM|CHROMA|RENAME|LONGSLICE|RGB|MAGIC|FLATTEN|PIXEL|CROP|THRESH|CONTRAST|COPYRIGHT|FLIP|NORMAL|BORDER|DUOTONE|ALPHA|CORRECT|PWA|BLANK|BLEND|SPRITE|FOCUS|PACK|EXPOSE|SCALE|MERGE|ROTATE|MASK|MEDIAN|ALPHAMASK|HISTEQ|EMBOSS|CC|DITHER|CLAHE|SHA256|POLAR|CMYK|DAMAGE|LEVELS|DEFRINGE|MATCH|EDGE|SHADOW|SSIM|STRAIGHTEN|MASKCOMP|PHASH|RESP|DESKEW|POSTERIZE|TIFF|OIL|REFLECT|PDF|FEATHER|ADAPTIVE|TIFFSPLIT|MOTION|SKETCH|QUANT|GIFSEQ|PGRID|PNGOPT|BLURBG|GAUSS|GIFEDIT|TRACE|THASH|SVGRASTER|SVGOPT|DATESTAMP)-\d+$/.test(code)
}
