import {
  MAX_GRID_SOURCE_EDGE,
  MAX_GRID_SOURCE_PIXELS,
  parsePixelGridConfig,
  type PixelGridReport,
} from '../core/pixel-grid'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { runWorkerJob } from './worker-client'
import type { B14ProcessedResult } from './b14-types'

interface GridWorkerRequest { width: number; height: number; data: Uint8Array; config: unknown }
interface GridWorkerResult { bytes: Uint8Array; report: PixelGridReport }

export async function processPixelGridFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('PGRID-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const config = parsePixelGridConfig(rawConfig)
    if (options.isCancelled?.()) throw new ToolkitError('PGRID-9001', 'cancelled')
    const decoded = await decodeFileToRgba(file, 'from-image', {
      maxPixels: MAX_GRID_SOURCE_PIXELS,
      maxEdge: MAX_GRID_SOURCE_EDGE,
    })
    if (options.isCancelled?.()) throw new ToolkitError('PGRID-9001', 'cancelled')
    const pixels = new Uint8Array(decoded.data.buffer, decoded.data.byteOffset, decoded.data.byteLength)
    const result = await runWorkerJob<GridWorkerRequest, GridWorkerResult>({
      createWorker: () => new Worker(new URL('../workers/pixel-grid.worker.ts', import.meta.url), { type: 'module' }),
      request: { width: decoded.width, height: decoded.height, data: pixels, config },
      transfer: [pixels.buffer],
      isCancelled: options.isCancelled,
      prefix: 'PGRID',
    })
    const blob = new Blob([result.bytes], { type: 'image/png' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-pixel-grid.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.report.outputWidth,
      height: result.report.outputHeight,
      blob,
      sourceWidth: result.report.sourceWidth,
      sourceHeight: result.report.sourceHeight,
      totalPixels: result.report.totalOutputPixels,
      operations: result.report.operations,
      pixelGrid: result.report,
    }
  } catch (error) {
    throw asToolkitError(error, 'pgrid')
  }
}
