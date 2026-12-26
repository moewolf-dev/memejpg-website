import { asToolkitError, ToolkitError } from '../core/errors'
import { computeHistogram, normalizeHistogramConfig, type HistogramResult } from '../core/histogram'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'

export { DEFAULT_HISTOGRAM_CONFIG, normalizeHistogramConfig } from '../core/histogram'

export interface HistogramProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  histogram: HistogramResult
}

export async function processHistogramFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<HistogramProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('HIST-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    normalizeHistogramConfig(rawConfig)
    const decoded = await decodeFileToRgba(file)
    const histogram = computeHistogram(decoded.data, decoded.width, decoded.height)
    const report = JSON.stringify(
      {
        tool: 'histogram-view',
        inputFormat: 'image',
        width: histogram.width,
        height: histogram.height,
        totalPixels: histogram.totalPixels,
        includedPixels: histogram.includedPixels,
        sampled: histogram.sampled,
        meanLuma: histogram.meanLuma,
        clippedHighlights: histogram.clippedHighlights,
        clippedShadows: histogram.clippedShadows,
        histograms: {
          red: histogram.red,
          green: histogram.green,
          blue: histogram.blue,
          luminance: histogram.luminance,
        },
      },
      null,
      2,
    )
    const blob = new Blob([report], { type: 'application/json' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-histogram.json`, options.usedNames),
      mime: 'application/json',
      bytes: blob.size,
      width: decoded.width,
      height: decoded.height,
      blob,
      histogram,
    }
  } catch (error) {
    throw asToolkitError(error, 'hist')
  }
}
