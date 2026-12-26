import {
  DEFAULT_EXIF_CONFIG,
  applyOrientation,
  cleanBytesLossless,
  normalizeExifConfig,
  parseImageMetadata,
  stripJpegMetadata,
  type ExifConfig,
  type ImageMetadata,
} from '../core/exif'
import { asToolkitError, ToolkitError } from '../core/errors'
import {
  MAX_TOOLKIT_EDGE,
  MAX_TOOLKIT_FILE_BYTES,
  MAX_TOOLKIT_PIXELS,
  baseName,
  rgbaToBlob,
  uniqueName,
} from './image-io'

export { DEFAULT_EXIF_CONFIG, normalizeExifConfig }

export const MAX_EXIF_FILES = 50
const PREVIEW_BYTES = 1024 * 1024

export interface ExifProcessedFile {
  id: string
  name: string
  mime: string
  bytes: number
  width: number | null
  height: number | null
  blob: Blob
  before: ImageMetadata
  gpsRemoved: boolean
  reencoded: boolean
  changed: boolean
  orientationFixed: boolean
  orientationDropped: boolean
}

export async function inspectExifFile(file: File): Promise<ImageMetadata> {
  const head = new Uint8Array(await file.slice(0, Math.min(file.size, PREVIEW_BYTES)).arrayBuffer())
  return parseImageMetadata(head, file.name, file.size)
}

async function readFull(file: File): Promise<Uint8Array> {
  if (file.size > MAX_TOOLKIT_FILE_BYTES) {
    throw new ToolkitError('EXIF-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
  }
  return new Uint8Array(await file.arrayBuffer())
}

async function reencodeOriented(file: File, orientation: number, mime: string, storedWidth: number | null): Promise<{ blob: Blob; width: number; height: number }> {
  let bitmap: ImageBitmap
  let browserAlreadyOriented = false
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'none' } as ImageBitmapOptions)
    if (orientation >= 5 && storedWidth !== null && storedWidth > 0 && bitmap.width !== storedWidth) {
      // Some engines ignore imageOrientation:'none' and auto-orient; in that case the pixels are already upright.
      browserAlreadyOriented = true
    }
  } catch {
    bitmap = await createImageBitmap(file)
    browserAlreadyOriented = true
  }
  try {
    if (bitmap.width * bitmap.height > MAX_TOOLKIT_PIXELS || Math.max(bitmap.width, bitmap.height) > MAX_TOOLKIT_EDGE) {
      throw new ToolkitError('EXIF-1004', 'image is too large to re-encode safely')
    }
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) throw new ToolkitError('EXIF-1002', 'canvas is unavailable')
    context.drawImage(bitmap, 0, 0)
    let data = context.getImageData(0, 0, bitmap.width, bitmap.height).data
    let width = bitmap.width
    let height = bitmap.height
    if (!browserAlreadyOriented) {
      const oriented = applyOrientation(data, width, height, orientation)
      data = oriented.data
      width = oriented.width
      height = oriented.height
    }
    const blob = await rgbaToBlob(data, width, height, mime, mime === 'image/jpeg' ? 0.92 : undefined)
    return { blob, width, height }
  } finally {
    bitmap.close()
  }
}

export async function processExifFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<ExifProcessedFile> {
  try {
    const { config }: { config: ExifConfig } = normalizeExifConfig(rawConfig)
    const bytes = await readFull(file)
    const before = parseImageMetadata(bytes, file.name, file.size)
    if (before.format === 'unsupported') {
      throw new ToolkitError('EXIF-1003', 'only JPEG files are supported')
    }
    const orientation = before.orientation ?? 1
    const wantReencode = config.mode === 'all' && config.fixOrientation && orientation > 1
    let outBytes: Uint8Array
    const mime = 'image/jpeg'
    let blob: Blob
    let width = before.width
    let height = before.height
    let reencoded = false
    let changed = false
    let orientationFixed = false
    let orientationDropped = false

    if (wantReencode) {
      const result = await reencodeOriented(file, orientation, mime, before.width)
      // Canvas encoders may attach their own ICC/APP segments; strip again so keepColorProfile is honoured.
      outBytes = stripJpegMetadata(new Uint8Array(await result.blob.arrayBuffer()), { keepColorProfile: config.keepColorProfile }).bytes
      blob = new Blob([outBytes], { type: mime })
      width = result.width
      height = result.height
      reencoded = true
      changed = true
      orientationFixed = true
    } else {
      const cleaned = cleanBytesLossless(bytes, config)
      outBytes = cleaned.bytes
      changed = cleaned.changed
      blob = new Blob([outBytes], { type: mime })
      if (config.mode === 'all' && orientation > 1 && !config.fixOrientation) orientationDropped = true
      if (config.mode === 'gps' && !before.hasGps && !cleaned.changed) changed = false
    }
    const ext = 'jpg'
    const name = uniqueName(`${baseName(file.name)}-clean.${ext}`, options.usedNames)
    return {
      id: options.id,
      name,
      mime,
      bytes: outBytes.length,
      width,
      height,
      blob,
      before,
      gpsRemoved: config.mode === 'gps' && before.hasGps,
      reencoded,
      changed,
      orientationFixed,
      orientationDropped,
    }
  } catch (error) {
    throw asToolkitError(error, 'exif')
  }
}

export function metadataJsonPayload(entries: Array<{ name: string; size: number; type: string; metadata: ImageMetadata }>): string {
  return JSON.stringify(
    {
      generator: 'MemeJPG EXIF Cleaner',
      exportedAt: new Date().toISOString(),
      note: 'Metadata is parsed locally in the browser; no image bytes were uploaded.',
      files: entries.map((entry) => ({
        fileName: entry.name,
        size: entry.size,
        type: entry.type,
        format: entry.metadata.format,
        width: entry.metadata.width,
        height: entry.metadata.height,
        orientation: entry.metadata.orientation,
        gps: entry.metadata.gps,
        flags: {
          exif: entry.metadata.hasExif,
          gps: entry.metadata.hasGps,
          xmp: entry.metadata.hasXmp,
          iptc: entry.metadata.hasIptc,
          icc: entry.metadata.hasIcc,
          comments: entry.metadata.hasComments,
          thumbnail: entry.metadata.hasThumbnail,
        },
        tags: entry.metadata.tags,
      })),
    },
    null,
    2,
  )
}
