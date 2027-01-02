import {
  MAX_GIFEDIT_INPUT_BYTES,
  MAX_GIFEDIT_OUTPUT_BYTES,
  parseGifEditConfig,
  type GifEditReport,
} from '../core/gif-edit'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, uniqueName } from './image-io'
import { runWorkerJob } from './worker-client'
import type { B14ProcessedResult } from './b14-types'

interface GifEditWorkerRequest { data: Uint8Array; config: unknown }
interface GifEditWorkerResult { bytes: Uint8Array; report: GifEditReport }

export async function processGifEditFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_GIFEDIT_INPUT_BYTES) {
      throw new ToolkitError('GIFEDIT-1004', `${file.name} is larger than ${Math.round(MAX_GIFEDIT_INPUT_BYTES / 1024 / 1024)} MB`)
    }
    const config = parseGifEditConfig(rawConfig)
    if (options.isCancelled?.()) throw new ToolkitError('GIFEDIT-9001', 'cancelled')
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (options.isCancelled?.()) throw new ToolkitError('GIFEDIT-9001', 'cancelled')
    const result = await runWorkerJob<GifEditWorkerRequest, GifEditWorkerResult>({
      createWorker: () => new Worker(new URL('../workers/gif-edit.worker.ts', import.meta.url), { type: 'module' }),
      request: { data: bytes, config },
      transfer: [bytes.buffer],
      isCancelled: options.isCancelled,
      prefix: 'GIFEDIT',
    })
    if (result.bytes.length > MAX_GIFEDIT_OUTPUT_BYTES) throw new ToolkitError('GIFEDIT-1004', 'output byte limit exceeded')
    const blob = new Blob([result.bytes], { type: 'image/gif' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-edited.gif`, options.usedNames),
      mime: 'image/gif',
      bytes: blob.size,
      width: result.report.width,
      height: result.report.height,
      blob,
      frameCount: result.report.outputFrames,
      totalPixels: result.report.totalPixels,
      operations: result.report.operations,
      gifEdit: result.report,
    }
  } catch (error) {
    throw asToolkitError(error, 'gifedit')
  }
}
