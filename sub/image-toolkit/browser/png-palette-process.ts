import {
  MAX_PALETTE_EDGE,
  MAX_PALETTE_OUTPUT_BYTES,
  MAX_PALETTE_PIXELS,
  parsePaletteQuantizeConfig,
  type PaletteQuantizeReport,
} from '../core/png-palette-quantize'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { runWorkerJob } from './worker-client'
import type { B14ProcessedResult } from './b14-types'

interface PaletteWorkerRequest { width: number; height: number; data: Uint8Array; config: unknown }
interface PaletteWorkerResult { bytes: Uint8Array; report: PaletteQuantizeReport }

export async function processPngPaletteFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('QUANT-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const config = parsePaletteQuantizeConfig(rawConfig)
    if (options.isCancelled?.()) throw new ToolkitError('QUANT-9001', 'cancelled')
    const decoded = await decodeFileToRgba(file, 'from-image', {
      maxPixels: MAX_PALETTE_PIXELS,
      maxEdge: MAX_PALETTE_EDGE,
    })
    if (options.isCancelled?.()) throw new ToolkitError('QUANT-9001', 'cancelled')
    const pixels = new Uint8Array(decoded.data.buffer, decoded.data.byteOffset, decoded.data.byteLength)
    const result = await runWorkerJob<PaletteWorkerRequest, PaletteWorkerResult>({
      createWorker: () => new Worker(new URL('../workers/png-palette.worker.ts', import.meta.url), { type: 'module' }),
      request: { width: decoded.width, height: decoded.height, data: pixels, config },
      transfer: [pixels.buffer],
      isCancelled: options.isCancelled,
      prefix: 'QUANT',
    })
    if (result.bytes.length > MAX_PALETTE_OUTPUT_BYTES) throw new ToolkitError('QUANT-1004', 'output byte limit exceeded')
    const blob = new Blob([result.bytes], { type: 'image/png' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-palette.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: decoded.width,
      height: decoded.height,
      blob,
      totalPixels: decoded.width * decoded.height,
      operations: result.report.operations,
      quant: result.report,
    }
  } catch (error) {
    throw asToolkitError(error, 'quant')
  }
}
