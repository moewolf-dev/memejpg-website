import {
  compositeMaskPixels,
  MAX_MASK_COMPOSITE_EDGE,
  MAX_MASK_COMPOSITE_PIXELS,
  MASK_COMPOSITE_SEMANTICS,
  type MaskCompositeReport,
} from '../core/mask-composite'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B14ProcessedResult } from './b14-types'

export async function processMaskCompositeFiles(
  files: File[],
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
): Promise<B14ProcessedResult> {
  try {
    void rawConfig
    if (files.length !== 3) throw new ToolkitError('MASKCOMP-1006', 'need exactly foreground, background and mask')
    for (const file of files) {
      if (file.size > MAX_TOOLKIT_FILE_BYTES) {
        throw new ToolkitError('MASKCOMP-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
      }
    }
    const limits = { maxPixels: MAX_MASK_COMPOSITE_PIXELS, maxEdge: MAX_MASK_COMPOSITE_EDGE }
    if (options.isCancelled?.()) throw new ToolkitError('MASKCOMP-9001', 'cancelled')
    const fg = await decodeFileToRgba(files[0], 'from-image', limits)
    if (options.isCancelled?.()) throw new ToolkitError('MASKCOMP-9001', 'cancelled')
    const bg = await decodeFileToRgba(files[1], 'from-image', limits)
    if (options.isCancelled?.()) throw new ToolkitError('MASKCOMP-9001', 'cancelled')
    const mask = await decodeFileToRgba(files[2], 'from-image', limits)
    if (options.isCancelled?.()) throw new ToolkitError('MASKCOMP-9001', 'cancelled')
    if (fg.width !== bg.width || fg.height !== bg.height || fg.width !== mask.width || fg.height !== mask.height) {
      throw new ToolkitError('MASKCOMP-1005', 'foreground, background and mask sizes differ')
    }
    const result = await compositeMaskPixels(
      fg.data, fg.width, fg.height,
      bg.data, bg.width, bg.height,
      mask.data, mask.width, mask.height,
      { shouldCancel: options.isCancelled },
    )
    if (options.isCancelled?.()) throw new ToolkitError('MASKCOMP-9001', 'cancelled')
    const blob = await sanitizedPng(result.data, result.width, result.height, 'MASKCOMP-1002')
    const report: MaskCompositeReport = {
      width: result.width,
      height: result.height,
      totalPixels: result.totalPixels,
      operations: result.operations,
      visibleMaskPixels: result.visibleMaskPixels,
      maskedForegroundPixels: result.maskedForegroundPixels,
      transparentOutputPixels: result.transparentOutputPixels,
      semantics: MASK_COMPOSITE_SEMANTICS,
    }
    return {
      id: options.id,
      name: uniqueName(`${baseName(files[0].name)}-composite.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      totalPixels: result.totalPixels,
      operations: result.operations,
      maskComposite: report,
    }
  } catch (error) {
    throw asToolkitError(error, 'maskcomp')
  }
}
