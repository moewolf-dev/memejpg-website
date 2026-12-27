import { analyzeBlankPixels, normalizeBlankDetectConfig, type BlankDetectConfig } from '../core/blank-detect'
import { asToolkitError, ToolkitError } from '../core/errors'
import { decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES } from './image-io'

export { DEFAULT_BLANK_DETECT_CONFIG, normalizeBlankDetectConfig } from '../core/blank-detect'

export interface BlankDetectProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  blank: boolean
  kind: 'transparent' | 'uniform' | 'content'
  tolerance: number
  dominantColor: string
  meanRgb: [number, number, number]
  maxDeviation: number
  transparentPixels: number
  partialPixels: number
  opaquePixels: number
  visiblePixels: number
  totalPixels: number
  transparentRatio: number
}

export async function processBlankDetectFile(
  file: File,
  rawConfig: unknown,
  options: { id: string },
): Promise<BlankDetectProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('BLANK-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config }: { config: BlankDetectConfig } = normalizeBlankDetectConfig(rawConfig)
    const decoded = await decodeFileToRgba(file)
    const analysis = analyzeBlankPixels(decoded.data, decoded.width, decoded.height, config.tolerance)
    const entry = { tool: 'blank-detect', file: file.name, alphaSemantics: 'alpha=0 ignored for colour uniformity; alpha>0 visible', ...analysis }
    const blob = new Blob([JSON.stringify(entry, null, 2)], { type: 'application/json' })
    return {
      id: options.id,
      name: file.name,
      mime: 'application/json',
      bytes: blob.size,
      width: analysis.width,
      height: analysis.height,
      blob,
      blank: analysis.blank,
      kind: analysis.kind,
      tolerance: analysis.tolerance,
      dominantColor: analysis.dominantColor,
      meanRgb: analysis.meanRgb,
      maxDeviation: analysis.maxDeviation,
      transparentPixels: analysis.transparentPixels,
      partialPixels: analysis.partialPixels,
      opaquePixels: analysis.opaquePixels,
      visiblePixels: analysis.visiblePixels,
      totalPixels: analysis.totalPixels,
      transparentRatio: analysis.transparentRatio,
    }
  } catch (error) {
    throw asToolkitError(error, 'blank')
  }
}
