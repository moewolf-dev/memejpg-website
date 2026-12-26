import { asToolkitError, ToolkitError } from '../core/errors'
import {
  longSliceRanges,
  MAX_LONG_FILE_BYTES,
  MAX_LONG_INPUT_EDGE,
  MAX_LONG_INPUT_PIXELS,
  MAX_LONG_OUTPUT_EDGE,
  MAX_LONG_OUTPUT_PIXELS,
  MAX_LONG_SLICES,
  normalizeLongSliceConfig,
  type LongSliceConfig,
} from '../core/long-slice'
import { stripPngMetadata } from '../core/png'
import { cropRgba } from '../core/trim'
import { baseName, buildZipBlob, decodeFileToRgba, rgbaToBlob, uniqueName } from './image-io'

export {
  DEFAULT_LONG_SLICE_CONFIG,
  longSliceRanges,
  MAX_LONG_FILE_BYTES,
  MAX_LONG_INPUT_EDGE,
  MAX_LONG_INPUT_PIXELS,
  MAX_LONG_OUTPUT_EDGE,
  MAX_LONG_OUTPUT_PIXELS,
  MAX_LONG_SLICES,
  MAX_LONG_SLICE_HEIGHT,
  MIN_LONG_SLICE_HEIGHT,
  normalizeLongSliceConfig,
} from '../core/long-slice'

export interface LongSliceTile {
  index: number
  y: number
  name: string
  width: number
  height: number
  bytes: number
  blob: Blob
}

export interface LongSliceProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  archive: Blob
  tiles: LongSliceTile[]
  format: string
  sliceHeight: number
  sliceCount: number
  tailHeight: number
}

export async function processLongSliceFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<LongSliceProcessedResult> {
  try {
    const { config }: { config: LongSliceConfig } = normalizeLongSliceConfig(rawConfig)
    if (file.size > MAX_LONG_FILE_BYTES) {
      throw new ToolkitError('LONGSLICE-1004', `${file.name} is larger than ${Math.round(MAX_LONG_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const decoded = await decodeFileToRgba(file, 'from-image', { maxPixels: MAX_LONG_INPUT_PIXELS, maxEdge: MAX_LONG_INPUT_EDGE })
    const ranges = longSliceRanges(decoded.height, config.height)
    if (ranges.length === 0) throw new ToolkitError('LONGSLICE-1002', 'image is too small to slice')
    if (ranges.length > MAX_LONG_SLICES) {
      throw new ToolkitError('LONGSLICE-1004', `image would produce ${ranges.length} slices (max ${MAX_LONG_SLICES})`)
    }
    const maxSliceHeight = Math.min(config.height, decoded.height)
    if (
      decoded.width > MAX_LONG_OUTPUT_EDGE ||
      maxSliceHeight > MAX_LONG_OUTPUT_EDGE ||
      decoded.width * maxSliceHeight > MAX_LONG_OUTPUT_PIXELS
    ) {
      throw new ToolkitError('LONGSLICE-1004', `slice exceeds ${MAX_LONG_OUTPUT_EDGE}px edge or ${MAX_LONG_OUTPUT_PIXELS} pixels; lower the slice height`)
    }
    const mime = config.format === 'jpeg' ? 'image/jpeg' : 'image/png'
    const ext = config.format === 'jpeg' ? 'jpg' : 'png'
    const base = baseName(file.name)
    const tiles: LongSliceTile[] = []
    for (const range of ranges) {
      if (options.isCancelled?.()) throw new Error('cancelled')
      const data = cropRgba(decoded.data, decoded.width, { x: 0, y: range.y, width: decoded.width, height: range.height })
      const rawBlob = await rgbaToBlob(data, decoded.width, range.height, mime, mime === 'image/jpeg' ? 0.92 : undefined)
      let blob = rawBlob
      if (mime === 'image/png') {
        const sanitized = stripPngMetadata(new Uint8Array(await rawBlob.arrayBuffer()))
        blob = new Blob([sanitized], { type: mime })
      }
      const name = uniqueName(`${base}-slice-${String(range.index).padStart(2, '0')}.${ext}`, options.usedNames)
      tiles.push({ index: range.index, y: range.y, name, width: decoded.width, height: range.height, bytes: blob.size, blob })
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
    }
    const archive = await buildZipBlob(tiles.map((tile) => ({ name: tile.name, blob: tile.blob })))
    if (options.isCancelled?.()) throw new Error('cancelled')
    const last = tiles[tiles.length - 1]
    return {
      id: options.id,
      name: uniqueName(`${base}-slices.zip`, options.usedNames),
      mime: 'application/zip',
      bytes: archive.size,
      width: decoded.width,
      height: decoded.height,
      blob: tiles[0].blob,
      archive,
      tiles,
      format: config.format,
      sliceHeight: config.height,
      sliceCount: tiles.length,
      tailHeight: last.height,
    }
  } catch (error) {
    throw asToolkitError(error, 'longslice')
  }
}
