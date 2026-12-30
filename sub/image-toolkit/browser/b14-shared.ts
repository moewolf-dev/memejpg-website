import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B14ProcessedResult } from './b14-types'

export function assertFileSize(file: File, prefix: 'CROP' | 'MERGE' | 'ROTATE' | 'MASK' | 'MEDIAN' | 'ALPHAMASK' | 'HISTEQ' | 'EMBOSS' | 'CC' | 'DITHER' | 'CLAHE' | 'POLAR'): void {
  if (file.size > MAX_TOOLKIT_FILE_BYTES) {
    throw new ToolkitError(`${prefix}-1004` as 'CROP-1004' | 'MERGE-1004' | 'ROTATE-1004' | 'MASK-1004' | 'MEDIAN-1004' | 'ALPHAMASK-1004' | 'HISTEQ-1004' | 'EMBOSS-1004' | 'CC-1004' | 'DITHER-1004' | 'CLAHE-1004' | 'POLAR-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
  }
}

export async function processSinglePngFile<T extends { data: Uint8ClampedArray; width: number; height: number }>(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; isCancelled?: () => boolean },
  prefix: 'HISTEQ' | 'EMBOSS' | 'CC' | 'DITHER' | 'CLAHE' | 'MEDIAN' | 'ROTATE' | 'CROP' | 'POLAR',
  tool: 'histeq' | 'emboss' | 'cc' | 'dither' | 'clahe' | 'median' | 'rotate' | 'crop' | 'polar',
  outputSuffix: string,
  run: (decoded: { data: Uint8ClampedArray; width: number; height: number }) => Promise<T>,
  limits?: { maxPixels?: number; maxEdge?: number },
  extras?: (result: T, file: File, name: string, usedNames: Set<string>, decoded: { data: Uint8ClampedArray; width: number; height: number }) => Partial<B14ProcessedResult>,
): Promise<B14ProcessedResult> {
  try {
    void rawConfig
    assertFileSize(file, prefix)
    const decoded = await decodeFileToRgba(file, 'from-image', limits)
    if (options.isCancelled?.()) throw new ToolkitError(`${prefix}-9001` as 'HISTEQ-9001' | 'EMBOSS-9001' | 'CC-9001' | 'DITHER-9001' | 'CLAHE-9001' | 'MEDIAN-9001' | 'ROTATE-9001' | 'CROP-9001' | 'POLAR-9001', 'cancelled')
    const result = await run(decoded)
    const blob = await sanitizedPng(result.data, result.width, result.height, `${prefix}-1002`)
    const name = uniqueName(`${baseName(file.name)}-${outputSuffix}.png`, options.usedNames)
    return {
      id: options.id,
      name,
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      ...(extras ? extras(result, file, name, options.usedNames, decoded) : {}),
    }
  } catch (error) {
    throw asToolkitError(error, tool)
  }
}
