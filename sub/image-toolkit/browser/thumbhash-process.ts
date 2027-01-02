import {
  MAX_THUMBHASH_SOURCE_EDGE,
  MAX_THUMBHASH_SOURCE_PIXELS,
  type ThumbHashReport,
} from '../core/thumbhash'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { runWorkerJob } from './worker-client'
import type { B14ProcessedResult } from './b14-types'

interface ThumbHashWorkerRequest { width: number; height: number; data: Uint8Array }
interface ThumbHashWorkerResult { previewPng: Uint8Array; report: ThumbHashReport }

export async function processThumbHashFile(
  file: File,
  _rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('THASH-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    if (options.isCancelled?.()) throw new ToolkitError('THASH-9001', 'cancelled')
    const decoded = await decodeFileToRgba(file, 'from-image', {
      maxPixels: MAX_THUMBHASH_SOURCE_PIXELS,
      maxEdge: MAX_THUMBHASH_SOURCE_EDGE,
    })
    if (options.isCancelled?.()) throw new ToolkitError('THASH-9001', 'cancelled')
    const pixels = new Uint8Array(decoded.data.buffer, decoded.data.byteOffset, decoded.data.byteLength)
    const result = await runWorkerJob<ThumbHashWorkerRequest, ThumbHashWorkerResult>({
      createWorker: () => new Worker(new URL('../workers/thumbhash.worker.ts', import.meta.url), { type: 'module' }),
      request: { width: decoded.width, height: decoded.height, data: pixels },
      transfer: [pixels.buffer],
      isCancelled: options.isCancelled,
      prefix: 'THASH',
    })
    const previewBlob = new Blob([result.previewPng], { type: 'image/png' })
    const base = baseName(file.name)
    const name = uniqueName(`${base}-thumbhash.png`, options.usedNames)
    const textName = uniqueName(`${base}-thumbhash.txt`, options.usedNames)
    const reportName = uniqueName(`${base}-thumbhash.json`, options.usedNames)
    const textBlob = new Blob([result.report.hashBase64], { type: 'text/plain;charset=utf-8' })
    const reportBlob = new Blob([JSON.stringify(result.report, null, 2)], { type: 'application/json' })
    return {
      id: options.id,
      name,
      mime: 'image/png',
      bytes: previewBlob.size,
      width: decoded.width,
      height: decoded.height,
      blob: previewBlob,
      textBlob,
      textName,
      reportBlob,
      reportName,
      totalPixels: decoded.width * decoded.height,
      operations: result.report.operations,
      thumbHash: result.report,
    }
  } catch (error) {
    throw asToolkitError(error, 'thash')
  }
}
