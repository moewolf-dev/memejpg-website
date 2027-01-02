import {
  MAX_PNGOPT_INPUT_BYTES,
  MAX_PNGOPT_OUTPUT_BYTES,
  type PngLosslessOptimizeReport,
} from '../core/png-lossless-optimize'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, uniqueName } from './image-io'
import { runWorkerJob } from './worker-client'
import type { B14ProcessedResult } from './b14-types'

interface PngOptWorkerRequest { data: Uint8Array }
interface PngOptWorkerResult { bytes: Uint8Array; report: PngLosslessOptimizeReport }

export async function processPngLosslessOptimizeFile(
  file: File,
  _rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_PNGOPT_INPUT_BYTES) {
      throw new ToolkitError('PNGOPT-1004', `${file.name} is larger than ${Math.round(MAX_PNGOPT_INPUT_BYTES / 1024 / 1024)} MB`)
    }
    if (options.isCancelled?.()) throw new ToolkitError('PNGOPT-9001', 'cancelled')
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (options.isCancelled?.()) throw new ToolkitError('PNGOPT-9001', 'cancelled')
    const result = await runWorkerJob<PngOptWorkerRequest, PngOptWorkerResult>({
      createWorker: () => new Worker(new URL('../workers/png-lossless-optimize.worker.ts', import.meta.url), { type: 'module' }),
      request: { data: bytes },
      transfer: [bytes.buffer],
      isCancelled: options.isCancelled,
      prefix: 'PNGOPT',
    })
    if (result.bytes.length > MAX_PNGOPT_OUTPUT_BYTES) throw new ToolkitError('PNGOPT-1004', 'output byte limit exceeded')
    const blob = new Blob([result.bytes], { type: 'image/png' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-optimized.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.report.width,
      height: result.report.height,
      blob,
      totalPixels: result.report.width * result.report.height,
      operations: result.report.operations,
      pngOptimize: result.report,
    }
  } catch (error) {
    throw asToolkitError(error, 'pngopt')
  }
}
