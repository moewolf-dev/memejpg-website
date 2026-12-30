import { measureScale, normalizeScaleMeasureConfig, type ScaleMeasureConfig } from '../core/scale-measure'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import type { B14ProcessedResult } from './b14-types'

export async function processScaleMeasureFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('SCALE-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config }: { config: ScaleMeasureConfig } = normalizeScaleMeasureConfig(rawConfig)
    const decoded = await decodeFileToRgba(file)
    const measured = measureScale(config, decoded.width, decoded.height)
    const entry = { file: file.name, ...measured }
    const blob = new Blob([JSON.stringify(entry, null, 2)], { type: 'application/json' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-scale.json`, options.usedNames),
      mime: 'application/json',
      bytes: blob.size,
      width: measured.width,
      height: measured.height,
      blob,
      tool: measured.tool,
      version: measured.version,
      unit: measured.unit,
      unitLength: measured.unitLength,
      unitsPerPixel: measured.unitsPerPixel,
      referencePixelLength: measured.reference.pixelLength,
      reference: measured.reference,
      measurementCount: measured.measurementCount,
      measurements: measured.measurements,
      assumptions: measured.assumptions,
      deviceIndependent: measured.deviceIndependent,
    }
  } catch (error) {
    throw asToolkitError(error, 'scale')
  }
}
