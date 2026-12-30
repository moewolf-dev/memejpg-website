import { asToolkitError, ToolkitError } from '../core/errors'
import {
  MAX_SSIM_EDGE,
  MAX_SSIM_PIXELS,
  ssimMapGray,
  ssimPixels,
  type SsimSummary,
} from '../core/ssim'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B14ProcessedResult } from './b14-types'

export async function processSsimFiles(
  files: File[],
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    if (files.length !== 2) throw new ToolkitError('SSIM-1006', 'SSIM needs exactly two files: image A then image B')
    for (const file of files) {
      if (file.size > MAX_TOOLKIT_FILE_BYTES) {
        throw new ToolkitError('SSIM-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
      }
    }
    if (options.isCancelled?.()) throw new ToolkitError('SSIM-9001', 'cancelled')
    const a = await decodeFileToRgba(files[0], 'from-image', { maxPixels: MAX_SSIM_PIXELS, maxEdge: MAX_SSIM_EDGE })
    if (options.isCancelled?.()) throw new ToolkitError('SSIM-9001', 'cancelled')
    const b = await decodeFileToRgba(files[1], 'from-image', { maxPixels: MAX_SSIM_PIXELS, maxEdge: MAX_SSIM_EDGE })
    if (options.isCancelled?.()) throw new ToolkitError('SSIM-9001', 'cancelled')
    if (a.width !== b.width || a.height !== b.height) throw new ToolkitError('SSIM-1005', 'image sizes differ')
    const result = await ssimPixels(
      a.data, a.width, a.height,
      b.data, b.width, b.height,
      rawConfig,
      { shouldCancel: options.isCancelled },
    )
    if (options.isCancelled?.()) throw new ToolkitError('SSIM-9001', 'cancelled')
    const visual = new Uint8ClampedArray(result.totalPixels * 4)
    for (let i = 0; i < result.totalPixels; i += 1) {
      const gray = ssimMapGray(result.map[i])
      const at = i * 4
      visual[at] = gray
      visual[at + 1] = gray
      visual[at + 2] = gray
      visual[at + 3] = 255
    }
    const blob = await sanitizedPng(visual, result.width, result.height, 'SSIM-1002')
    const summary: SsimSummary = {
      width: result.width,
      height: result.height,
      windowSize: result.windowSize,
      background: result.background,
      mssim: result.mssim,
      min: result.min,
      max: result.max,
      operations: result.operations,
      semantics: result.semantics,
    }
    const report = {
      tool: 'ssim',
      version: '1.0',
      imageA: { name: files[0].name, width: result.width, height: result.height },
      imageB: { name: files[1].name, width: result.width, height: result.height },
      config: result.config,
      luma: 'round(Rec.709 R,G,B) after alpha compositing over background',
      alphaRule: 'comp=round((C*alpha+bg*(255-alpha))/255); alpha=0 uses background and never reads hidden RGB',
      boundary: 'reflect-101 mirrored index padding, including images smaller than the window',
      window: 'uniform windowSize x windowSize, same-size output map',
      constants: result.constants,
      mapGray: 'clamp(round((ssim+1)*127.5),0,255) opaque RGBA',
      mssim: result.mssim,
      min: result.min,
      max: result.max,
      ssimMap: { width: result.width, height: result.height, data: Array.from(result.map) },
      notice: 'SSIM is a local structural similarity statistic under the documented settings; not a pixel-difference map or a guarantee of visual quality.',
    }
    const reportBlob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
    const base = baseName(files[0].name)
    return {
      id: options.id,
      name: uniqueName(`${base}-ssim.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      reportBlob,
      reportName: uniqueName(`${base}-ssim.json`, options.usedNames),
      totalPixels: result.totalPixels,
      operations: result.operations,
      ssim: summary,
    }
  } catch (error) {
    throw asToolkitError(error, 'ssim')
  }
}
