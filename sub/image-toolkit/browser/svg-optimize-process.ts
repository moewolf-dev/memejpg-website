import {
  MAX_SVG_OPT_INPUT_BYTES,
  MAX_SVG_OPT_OUTPUT_BYTES,
  parseSvgOptimizeConfig,
  type SvgOptimizeReport,
} from '../core/svg-optimize'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, uniqueName } from './image-io'
import { isSvgFile } from './svg-rasterize-process'
import { runWorkerJob } from './worker-client'
import type { B14ProcessedResult } from './b14-types'

interface SvgOptimizeWorkerRequest { svg: string; config: unknown }
interface SvgOptimizeWorkerResult { svg: string; report: SvgOptimizeReport }

export async function processSvgOptimizeFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (!isSvgFile(file)) throw new ToolkitError('SVGOPT-1003', 'only SVG files are supported')
    if (file.size > MAX_SVG_OPT_INPUT_BYTES) {
      throw new ToolkitError('SVGOPT-1004', `${file.name} is larger than ${Math.round(MAX_SVG_OPT_INPUT_BYTES / 1024)} KB`)
    }
    const config = parseSvgOptimizeConfig(rawConfig)
    if (options.isCancelled?.()) throw new ToolkitError('SVGOPT-9001', 'cancelled')
    const svg = await file.text()
    if (options.isCancelled?.()) throw new ToolkitError('SVGOPT-9001', 'cancelled')
    const result = await runWorkerJob<SvgOptimizeWorkerRequest, SvgOptimizeWorkerResult>({
      createWorker: () => new Worker(new URL('../workers/svg-optimize.worker.ts', import.meta.url), { type: 'module' }),
      request: { svg, config },
      isCancelled: options.isCancelled,
      prefix: 'SVGOPT',
    })
    const outputBytes = new TextEncoder().encode(result.svg).length
    if (outputBytes > MAX_SVG_OPT_OUTPUT_BYTES) throw new ToolkitError('SVGOPT-1004', 'output byte limit exceeded')
    const blob = new Blob([result.svg], { type: 'image/svg+xml' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-optimized.svg`, options.usedNames),
      mime: 'image/svg+xml',
      bytes: blob.size,
      width: result.report.width,
      height: result.report.height,
      blob,
      totalPixels: result.report.width * result.report.height,
      operations: result.report.pathCommands,
      svgOptimize: result.report,
    }
  } catch (error) {
    throw asToolkitError(error, 'svgopt')
  }
}
