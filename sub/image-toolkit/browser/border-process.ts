import { addBorderPixels, normalizeBorderConfig } from '../core/border'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_PIXELS, uniqueName } from './image-io'
import { sanitizedPng } from './png-output'
import type { B11ProcessedResult } from './b11-types'

export async function processBorderFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<B11ProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('BORDER-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config } = normalizeBorderConfig(rawConfig)
    if (config.top + config.right + config.bottom + config.left === 0) throw new ToolkitError('BORDER-1001', 'set at least one border width')
    const decoded = await decodeFileToRgba(file)
    const outWidth = decoded.width + config.left + config.right
    const outHeight = decoded.height + config.top + config.bottom
    if (outWidth > MAX_TOOLKIT_EDGE || outHeight > MAX_TOOLKIT_EDGE || outWidth * outHeight > MAX_TOOLKIT_PIXELS) {
      throw new ToolkitError('BORDER-1004', `output exceeds ${MAX_TOOLKIT_EDGE}px edge or ${MAX_TOOLKIT_PIXELS} pixels`)
    }
    const out = addBorderPixels(decoded.data, decoded.width, decoded.height, config)
    const blob = await sanitizedPng(out.data, out.width, out.height, 'BORDER-1002')
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-border.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: out.width,
      height: out.height,
      blob,
      totalPixels: out.totalPixels,
      inputWidth: out.inputWidth,
      inputHeight: out.inputHeight,
      top: out.top,
      right: out.right,
      bottom: out.bottom,
      left: out.left,
      color: out.color,
      transparent: out.transparent,
      borderPixels: out.borderPixels,
    }
  } catch (error) {
    throw asToolkitError(error, 'border')
  }
}
