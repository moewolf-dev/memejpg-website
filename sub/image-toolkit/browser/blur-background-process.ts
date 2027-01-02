import {
  MAX_BLURBG_SOURCE_EDGE,
  MAX_BLURBG_SOURCE_PIXELS,
  parseBlurBackgroundConfig,
  type BlurBackgroundReport,
} from '../core/blur-background'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { runWorkerJob } from './worker-client'
import type { B14ProcessedResult } from './b14-types'

interface BlurBgRequest { width: number; height: number; data: Uint8Array; config: unknown }
interface BlurBgResult { bytes: Uint8Array; report: BlurBackgroundReport }

export async function processBlurBackgroundFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('BLURBG-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const config = parseBlurBackgroundConfig(rawConfig)
    if (options.isCancelled?.()) throw new ToolkitError('BLURBG-9001', 'cancelled')
    const decoded = await decodeFileToRgba(file, 'from-image', {
      maxPixels: MAX_BLURBG_SOURCE_PIXELS,
      maxEdge: MAX_BLURBG_SOURCE_EDGE,
    })
    if (options.isCancelled?.()) throw new ToolkitError('BLURBG-9001', 'cancelled')
    const pixels = new Uint8Array(decoded.data.buffer, decoded.data.byteOffset, decoded.data.byteLength)
    const result = await runWorkerJob<BlurBgRequest, BlurBgResult>({
      createWorker: () => new Worker(new URL('../workers/blur-background.worker.ts', import.meta.url), { type: 'module' }),
      request: { width: decoded.width, height: decoded.height, data: pixels, config },
      transfer: [pixels.buffer],
      isCancelled: options.isCancelled,
      prefix: 'BLURBG',
    })
    const blob = new Blob([result.bytes], { type: 'image/png' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-blur-background.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.report.width,
      height: result.report.height,
      blob,
      totalPixels: result.report.totalPixels,
      operations: result.report.operations,
      blurBg: result.report,
    }
  } catch (error) {
    throw asToolkitError(error, 'blurbg')
  }
}
