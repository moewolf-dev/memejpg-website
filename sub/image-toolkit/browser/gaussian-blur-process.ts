import {
  MAX_GAUSSIAN_EDGE,
  MAX_GAUSSIAN_PIXELS,
  parseGaussianConfig,
  type GaussianReport,
} from '../core/gaussian-blur'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { runWorkerJob } from './worker-client'
import type { B14ProcessedResult } from './b14-types'

interface GaussianRequest { width: number; height: number; data: Uint8Array; config: unknown }
interface GaussianResult { bytes: Uint8Array; report: GaussianReport }

export async function processGaussianBlurFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('GAUSS-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const config = parseGaussianConfig(rawConfig)
    if (options.isCancelled?.()) throw new ToolkitError('GAUSS-9001', 'cancelled')
    const decoded = await decodeFileToRgba(file, 'from-image', {
      maxPixels: MAX_GAUSSIAN_PIXELS,
      maxEdge: MAX_GAUSSIAN_EDGE,
    })
    if (options.isCancelled?.()) throw new ToolkitError('GAUSS-9001', 'cancelled')
    const pixels = new Uint8Array(decoded.data.buffer, decoded.data.byteOffset, decoded.data.byteLength)
    const result = await runWorkerJob<GaussianRequest, GaussianResult>({
      createWorker: () => new Worker(new URL('../workers/gaussian-blur.worker.ts', import.meta.url), { type: 'module' }),
      request: { width: decoded.width, height: decoded.height, data: pixels, config },
      transfer: [pixels.buffer],
      isCancelled: options.isCancelled,
      prefix: 'GAUSS',
    })
    const blob = new Blob([result.bytes], { type: 'image/png' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-gaussian-blur.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.report.width,
      height: result.report.height,
      blob,
      totalPixels: result.report.totalPixels,
      operations: result.report.operations,
      gaussian: result.report,
    }
  } catch (error) {
    throw asToolkitError(error, 'gauss')
  }
}
