import {
  MAX_GIF_EDGE,
  MAX_GIF_FRAME_PIXELS,
  MAX_GIF_FRAMES,
  MAX_GIF_OUTPUT_BYTES,
  MAX_GIF_TOTAL_PIXELS,
  MIN_GIF_FRAMES,
  parseFramesToGifConfig,
  type FramesToGifReport,
} from '../core/frames-to-gif'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { runWorkerJob } from './worker-client'
import type { B14ProcessedResult } from './b14-types'

interface GifWorkerRequest { frames: Array<{ data: Uint8Array; width: number; height: number }>; config: unknown }
interface GifWorkerResult { bytes: Uint8Array; report: FramesToGifReport }

export async function processFramesToGifFiles(
  files: File[],
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (files.length < MIN_GIF_FRAMES) throw new ToolkitError('GIFSEQ-1006', `need at least ${MIN_GIF_FRAMES} frame images`)
    if (files.length > MAX_GIF_FRAMES) throw new ToolkitError('GIFSEQ-1004', `at most ${MAX_GIF_FRAMES} frames`)
    const config = parseFramesToGifConfig(rawConfig)
    for (const file of files) {
      if (file.size > MAX_TOOLKIT_FILE_BYTES) {
        throw new ToolkitError('GIFSEQ-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
      }
    }
    const frames: Array<{ data: Uint8Array; width: number; height: number }> = []
    let width = 0
    let height = 0
    let totalPixels = 0
    for (const file of files) {
      if (options.isCancelled?.()) throw new ToolkitError('GIFSEQ-9001', 'cancelled')
      const decoded = await decodeFileToRgba(file, 'from-image', {
        maxPixels: MAX_GIF_FRAME_PIXELS,
        maxEdge: MAX_GIF_EDGE,
      })
      if (options.isCancelled?.()) throw new ToolkitError('GIFSEQ-9001', 'cancelled')
      if (frames.length === 0) {
        width = decoded.width
        height = decoded.height
      } else if (decoded.width !== width || decoded.height !== height) {
        throw new ToolkitError('GIFSEQ-1005', 'all frames must have equal dimensions')
      }
      totalPixels += decoded.width * decoded.height
      if (totalPixels > MAX_GIF_TOTAL_PIXELS) throw new ToolkitError('GIFSEQ-1004', 'total frame pixel/memory limit exceeded')
      const pixels = new Uint8Array(decoded.data.buffer, decoded.data.byteOffset, decoded.data.byteLength)
      frames.push({ data: pixels, width: decoded.width, height: decoded.height })
    }
    if (options.isCancelled?.()) throw new ToolkitError('GIFSEQ-9001', 'cancelled')
    const result = await runWorkerJob<GifWorkerRequest, GifWorkerResult>({
      createWorker: () => new Worker(new URL('../workers/frames-to-gif.worker.ts', import.meta.url), { type: 'module' }),
      request: { frames, config },
      transfer: frames.map((frame) => frame.data.buffer),
      isCancelled: options.isCancelled,
      prefix: 'GIFSEQ',
    })
    if (result.bytes.length > MAX_GIF_OUTPUT_BYTES) throw new ToolkitError('GIFSEQ-1004', 'output byte limit exceeded')
    const blob = new Blob([result.bytes], { type: 'image/gif' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(files[0].name)}-animation.gif`, options.usedNames),
      mime: 'image/gif',
      bytes: blob.size,
      width,
      height,
      blob,
      frameCount: result.report.frames,
      sourceCount: files.length,
      totalPixels: result.report.totalPixels,
      operations: result.report.operations,
      gifSeq: result.report,
    }
  } catch (error) {
    throw asToolkitError(error, 'gifseq')
  }
}
