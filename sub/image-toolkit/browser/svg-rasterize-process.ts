import {
  MAX_SVG_RASTER_INPUT_BYTES,
  MAX_SVG_RASTER_OUTPUT_BYTES,
  parseSvgRasterizeConfig,
  type SvgRasterizeReport,
} from '../core/svg-rasterize'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, uniqueName } from './image-io'
import { runWorkerJob } from './worker-client'
import type { B14ProcessedResult } from './b14-types'

interface SvgRasterWorkerRequest { svg: string; config: unknown }
interface SvgRasterWorkerResult { png: Uint8Array; report: SvgRasterizeReport }

export function isSvgFile(file: File): boolean {
  const type = (file.type || '').toLowerCase()
  if (type === 'image/svg+xml') return true
  return /\.svg$/i.test(file.name)
}

export async function processSvgRasterizeFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (!isSvgFile(file)) throw new ToolkitError('SVGRASTER-1003', 'only SVG files are supported')
    if (file.size > MAX_SVG_RASTER_INPUT_BYTES) {
      throw new ToolkitError('SVGRASTER-1004', `${file.name} is larger than ${Math.round(MAX_SVG_RASTER_INPUT_BYTES / 1024)} KB`)
    }
    const config = parseSvgRasterizeConfig(rawConfig)
    if (options.isCancelled?.()) throw new ToolkitError('SVGRASTER-9001', 'cancelled')
    const svg = await file.text()
    if (options.isCancelled?.()) throw new ToolkitError('SVGRASTER-9001', 'cancelled')
    const result = await runWorkerJob<SvgRasterWorkerRequest, SvgRasterWorkerResult>({
      createWorker: () => new Worker(new URL('../workers/svg-rasterize.worker.ts', import.meta.url), { type: 'module' }),
      request: { svg, config },
      isCancelled: options.isCancelled,
      prefix: 'SVGRASTER',
    })
    if (result.png.length > MAX_SVG_RASTER_OUTPUT_BYTES) throw new ToolkitError('SVGRASTER-1004', 'output byte limit exceeded')
    const blob = new Blob([result.png], { type: 'image/png' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-raster.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.report.width,
      height: result.report.height,
      blob,
      totalPixels: result.report.width * result.report.height,
      operations: result.report.operations,
      svgRaster: result.report,
    }
  } catch (error) {
    throw asToolkitError(error, 'svgraster')
  }
}
