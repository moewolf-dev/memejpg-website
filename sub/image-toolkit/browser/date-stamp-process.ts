import {
  DATESTAMP_SEMANTICS,
  MAX_DATESTAMP_EDGE,
  MAX_DATESTAMP_INPUT_BYTES,
  MAX_DATESTAMP_OUTPUT_BYTES,
  MAX_DATESTAMP_PIXELS,
  parseDateStampConfig,
  parseDateStampExif,
  resolveDateStampDate,
  type DateStampRasterReport,
  type DateStampReport,
} from '../core/date-stamp'
import { asToolkitError, ToolkitError } from '../core/errors'
import { applyOrientation, stripJpegMetadata } from '../core/exif'
import { baseName, decodeFileToRgba, rgbaToBlob, uniqueName } from './image-io'
import { runWorkerJob } from './worker-client'
import type { B14ProcessedResult } from './b14-types'

interface DateStampWorkerRequest { width: number; height: number; data: Uint8Array; text: string; config: unknown }
interface DateStampWorkerResult { data: Uint8Array; report: DateStampRasterReport }

export function isJpegFile(file: File): boolean {
  const type = (file.type || '').toLowerCase()
  if (type === 'image/jpeg' || type === 'image/jpg') return true
  return /\.jpe?g$/i.test(file.name)
}

export async function processDateStampFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (!isJpegFile(file)) throw new ToolkitError('DATESTAMP-1003', 'only JPEG photos are supported')
    if (file.size > MAX_DATESTAMP_INPUT_BYTES) {
      throw new ToolkitError('DATESTAMP-1004', `${file.name} is larger than ${Math.round(MAX_DATESTAMP_INPUT_BYTES / 1024 / 1024)} MB`)
    }
    const config = parseDateStampConfig(rawConfig)
    if (options.isCancelled?.()) throw new ToolkitError('DATESTAMP-9001', 'cancelled')
    const bytes = new Uint8Array(await file.arrayBuffer())
    const exif = parseDateStampExif(bytes)
    if (exif.format !== 'jpeg') throw new ToolkitError('DATESTAMP-1003', 'only JPEG photos are supported')
    if (exif.width !== null && exif.height !== null) {
      if (Math.max(exif.width, exif.height) > MAX_DATESTAMP_EDGE || exif.width * exif.height > MAX_DATESTAMP_PIXELS) {
        throw new ToolkitError('DATESTAMP-1004', `image exceeds ${MAX_DATESTAMP_EDGE}px edge or ${MAX_DATESTAMP_PIXELS} pixels`)
      }
    }
    const resolved = resolveDateStampDate(exif, config)
    if (options.isCancelled?.()) throw new ToolkitError('DATESTAMP-9001', 'cancelled')
    const decoded = await decodeFileToRgba(file, 'none', {
      maxPixels: MAX_DATESTAMP_PIXELS,
      maxEdge: MAX_DATESTAMP_EDGE,
    })
    if (options.isCancelled?.()) throw new ToolkitError('DATESTAMP-9001', 'cancelled')
    let pixels = decoded.data
    let width = decoded.width
    let height = decoded.height
    if (exif.orientation > 1) {
      const browserAlreadyOriented = exif.orientation >= 5 && exif.width !== null && decoded.width !== exif.width
      if (!browserAlreadyOriented) {
        const oriented = applyOrientation(pixels, width, height, exif.orientation)
        pixels = oriented.data
        width = oriented.width
        height = oriented.height
      }
    }
    if (Math.max(width, height) > MAX_DATESTAMP_EDGE || width * height > MAX_DATESTAMP_PIXELS) {
      throw new ToolkitError('DATESTAMP-1004', `image exceeds ${MAX_DATESTAMP_EDGE}px edge or ${MAX_DATESTAMP_PIXELS} pixels`)
    }
    const transferable = new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.byteLength)
    const stamped = await runWorkerJob<DateStampWorkerRequest, DateStampWorkerResult>({
      createWorker: () => new Worker(new URL('../workers/date-stamp.worker.ts', import.meta.url), { type: 'module' }),
      request: { width, height, data: transferable, text: resolved.shownDate, config },
      transfer: [transferable.buffer],
      isCancelled: options.isCancelled,
      prefix: 'DATESTAMP',
    })
    if (options.isCancelled?.()) throw new ToolkitError('DATESTAMP-9001', 'cancelled')
    const rgba = new Uint8ClampedArray(stamped.data.buffer, stamped.data.byteOffset, stamped.data.byteLength)
    const encoded = await rgbaToBlob(rgba, width, height, 'image/jpeg', config.quality / 100)
    const rawBytes = new Uint8Array(await encoded.arrayBuffer())
    const stripped = stripJpegMetadata(rawBytes, { keepColorProfile: false })
    if (stripped.bytes.length > MAX_DATESTAMP_OUTPUT_BYTES) throw new ToolkitError('DATESTAMP-1004', 'output byte limit exceeded')
    const blob = new Blob([stripped.bytes], { type: 'image/jpeg' })
    const report: DateStampReport = {
      dateSource: resolved.dateSource,
      exifDate: exif.rawDate,
      exifStatus: exif.dateStatus,
      shownDate: resolved.shownDate,
      orientation: exif.orientation,
      rotated: exif.orientation > 1,
      position: config.position,
      fontSize: config.fontSize,
      color: config.color,
      opacity: config.opacity,
      quality: config.quality,
      bbox: stamped.report.bbox,
      glyphScale: stamped.report.glyphScale,
      spacing: stamped.report.spacing,
      outlineRadius: stamped.report.outlineRadius,
      stampedPixels: stamped.report.stampedPixels,
      outlinePixels: stamped.report.outlinePixels,
      changedPixels: stamped.report.changedPixels,
      metadataRemoved: true,
      metadataSegmentsRemoved: stripped.removed,
      outputWidth: width,
      outputHeight: height,
      outputBytes: blob.size,
      semantics: DATESTAMP_SEMANTICS,
    }
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-datestamp.jpg`, options.usedNames),
      mime: 'image/jpeg',
      bytes: blob.size,
      width,
      height,
      blob,
      totalPixels: width * height,
      operations: width * height + stamped.report.stampedPixels,
      dateStamp: report,
    }
  } catch (error) {
    throw asToolkitError(error, 'datestamp')
  }
}
