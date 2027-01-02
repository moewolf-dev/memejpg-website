import {
  MAX_TRACE_EDGE,
  MAX_TRACE_PIXELS,
  parseVectorTraceConfig,
  type VectorTraceReport,
} from '../core/vector-trace'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { runWorkerJob } from './worker-client'
import type { B14ProcessedResult } from './b14-types'

interface TraceWorkerRequest { width: number; height: number; data: Uint8Array; config: unknown }
interface TraceWorkerResult { svg: string; report: VectorTraceReport }

export async function processVectorTraceFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('TRACE-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const config = parseVectorTraceConfig(rawConfig)
    if (options.isCancelled?.()) throw new ToolkitError('TRACE-9001', 'cancelled')
    const decoded = await decodeFileToRgba(file, 'from-image', {
      maxPixels: MAX_TRACE_PIXELS,
      maxEdge: MAX_TRACE_EDGE,
    })
    if (options.isCancelled?.()) throw new ToolkitError('TRACE-9001', 'cancelled')
    const pixels = new Uint8Array(decoded.data.buffer, decoded.data.byteOffset, decoded.data.byteLength)
    const result = await runWorkerJob<TraceWorkerRequest, TraceWorkerResult>({
      createWorker: () => new Worker(new URL('../workers/vector-trace.worker.ts', import.meta.url), { type: 'module' }),
      request: { width: decoded.width, height: decoded.height, data: pixels, config },
      transfer: [pixels.buffer],
      isCancelled: options.isCancelled,
      prefix: 'TRACE',
    })
    const blob = new Blob([result.svg], { type: 'image/svg+xml' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-vector.svg`, options.usedNames),
      mime: 'image/svg+xml',
      bytes: blob.size,
      width: decoded.width,
      height: decoded.height,
      blob,
      totalPixels: decoded.width * decoded.height,
      operations: result.report.operations,
      trace: result.report,
    }
  } catch (error) {
    throw asToolkitError(error, 'trace')
  }
}
