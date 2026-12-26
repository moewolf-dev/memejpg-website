import { asToolkitError, ToolkitError } from '../core/errors'
import { centerSquareRect, normalizeSliceConfig, sliceRects, type SliceConfig } from '../core/slice'
import { cropRgba } from '../core/trim'
import { baseName, buildZipBlob, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, rgbaToBlob, uniqueName } from './image-io'

export { DEFAULT_SLICE_CONFIG, normalizeSliceConfig } from '../core/slice'

export interface SliceTile {
  name: string
  width: number
  height: number
  bytes: number
  blob: Blob
}

export interface SliceProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  archive: Blob
  tiles: SliceTile[]
}

async function squarePixels(file: File, fit: SliceConfig['fit']): Promise<{ data: Uint8ClampedArray; side: number }> {
  const decoded = await decodeFileToRgba(file)
  if (fit === 'cover') {
    const rect = centerSquareRect(decoded.width, decoded.height)
    return { data: cropRgba(decoded.data, decoded.width, rect), side: rect.width }
  }
  const side = Math.max(decoded.width, decoded.height)
  const canvas = document.createElement('canvas')
  canvas.width = side
  canvas.height = side
  const context = canvas.getContext('2d', { willReadFrequently: true })
  const source = document.createElement('canvas')
  source.width = decoded.width
  source.height = decoded.height
  const sourceContext = source.getContext('2d')
  if (!context || !sourceContext) throw new ToolkitError('SLICE-1002', 'canvas is unavailable')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, side, side)
  sourceContext.putImageData(new ImageData(new Uint8ClampedArray(decoded.data), decoded.width, decoded.height), 0, 0)
  context.drawImage(source, Math.floor((side - decoded.width) / 2), Math.floor((side - decoded.height) / 2))
  return { data: context.getImageData(0, 0, side, side).data, side }
}

export async function processSliceFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<SliceProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('SLICE-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config } = normalizeSliceConfig(rawConfig)
    const square = await squarePixels(file, config.fit)
    const rects = sliceRects(square.side, square.side)
    if (rects.length !== 9) throw new ToolkitError('SLICE-1002', 'image is too small to split into nine tiles')
    const mime = config.format === 'jpeg' ? 'image/jpeg' : 'image/png'
    const ext = config.format === 'jpeg' ? 'jpg' : 'png'
    const base = baseName(file.name)
    const tiles: SliceTile[] = []
    for (let index = 0; index < rects.length; index += 1) {
      const rect = rects[index]
      const data = cropRgba(square.data, square.side, rect)
      const blob = await rgbaToBlob(data, rect.width, rect.height, mime, mime === 'image/jpeg' ? 0.92 : undefined)
      const row = Math.floor(index / 3) + 1
      const col = (index % 3) + 1
      tiles.push({
        name: uniqueName(`${base}-r${row}c${col}.${ext}`, options.usedNames),
        width: rect.width,
        height: rect.height,
        bytes: blob.size,
        blob,
      })
    }
    const archive = await buildZipBlob(tiles.map((tile) => ({ name: tile.name, blob: tile.blob })))
    return {
      id: options.id,
      name: uniqueName(`${base}-9grid.zip`, options.usedNames),
      mime: 'application/zip',
      bytes: archive.size,
      width: square.side,
      height: square.side,
      blob: file,
      archive,
      tiles,
    }
  } catch (error) {
    throw asToolkitError(error, 'slice')
  }
}
