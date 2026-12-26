import { asToolkitError, ToolkitError } from '../core/errors'
import { normalizeMosaicConfig, clampMosaicRegions, renderMosaic, type MosaicConfig, type MosaicMode } from '../core/mosaic'
import { stripPngMetadata } from '../core/png'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, rgbaToBlob, uniqueName } from './image-io'

export { DEFAULT_MOSAIC_CONFIG, MAX_MOSAIC_REGIONS, normalizeMosaicConfig } from '../core/mosaic'

export interface MosaicProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  mode: MosaicMode
  color: string
  strength: number
  regions: Array<{ x: number; y: number; width: number; height: number }>
}

export async function processMosaicFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<MosaicProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('MOSAIC-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config }: { config: MosaicConfig } = normalizeMosaicConfig(rawConfig)
    if (config.regions.length === 0) throw new ToolkitError('MOSAIC-1007', 'select at least one region to mask')
    const decoded = await decodeFileToRgba(file)
    const clipped = clampMosaicRegions(config.regions, decoded.width, decoded.height)
    if (clipped.length === 0) throw new ToolkitError('MOSAIC-1007', 'select at least one region to mask')
    const data = renderMosaic(decoded.data, decoded.width, decoded.height, { ...config, regions: clipped })
    // Re-encoding to a flat PNG drops original EXIF/XMP/GPS/layers/thumbnails;
    // stripPngMetadata also removes engine-added ancillary chunks (e.g. WebKit eXIf).
    const rawBlob = await rgbaToBlob(data, decoded.width, decoded.height, 'image/png')
    const sanitized = stripPngMetadata(new Uint8Array(await rawBlob.arrayBuffer()))
    const blob = new Blob([sanitized], { type: 'image/png' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-redacted.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: decoded.width,
      height: decoded.height,
      blob,
      mode: config.mode,
      color: config.color,
      strength: config.strength,
      regions: clipped,
    }
  } catch (error) {
    throw asToolkitError(error, 'mosaic')
  }
}
