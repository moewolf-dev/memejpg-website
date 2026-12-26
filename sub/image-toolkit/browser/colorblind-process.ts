import {
  normalizeColorblindConfig,
  simulateRgba,
  type ColorBlindnessType,
  type ColorblindConfig,
} from '../core/colorblind'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, rgbaToBlob, uniqueName } from './image-io'

export { COLORBLIND_TYPES, DEFAULT_COLORBLIND_CONFIG, normalizeColorblindConfig } from '../core/colorblind'

export interface ColorblindProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  type: ColorBlindnessType
  anomalize: boolean
}

export async function processColorblindFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<ColorblindProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('COLOR-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config }: { config: ColorblindConfig } = normalizeColorblindConfig(rawConfig)
    const decoded = await decodeFileToRgba(file)
    const simulated = simulateRgba(decoded.data, config)
    const blob = await rgbaToBlob(simulated, decoded.width, decoded.height, 'image/png')
    const suffix = config.anomalize ? '-mild' : ''
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-${config.type}${suffix}.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: decoded.width,
      height: decoded.height,
      blob,
      type: config.type,
      anomalize: config.anomalize,
    }
  } catch (error) {
    throw asToolkitError(error, 'color')
  }
}
