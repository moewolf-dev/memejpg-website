import { asToolkitError, ToolkitError, type ToolkitTool } from '../core/errors'
import { addBorderPixels, normalizeBorderConfig } from '../core/border'
import { duotonePixels, normalizeDuotoneConfig } from '../core/duotone'
import { extractAlphaMask, normalizeAlphaExtractConfig } from '../core/alpha-extract'
import { stripPngMetadata } from '../core/png'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_EDGE, MAX_TOOLKIT_FILE_BYTES, MAX_TOOLKIT_PIXELS, rgbaToBlob, uniqueName } from './image-io'

export type B11Tool = 'add-border' | 'duotone' | 'alpha-extract'
export type B11Prefix = 'BORDER' | 'DUOTONE' | 'ALPHA'

export interface B11ProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  inputWidth?: number
  inputHeight?: number
  top?: number
  right?: number
  bottom?: number
  left?: number
  color?: string
  transparent?: boolean
  borderPixels?: number
  shadow?: string
  highlight?: string
  alphaPreserved?: boolean
  transparentPixels?: number
  partialPixels?: number
  opaquePixels?: number
  totalPixels: number
}

export async function processB11File(
  tool: B11Tool,
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<B11ProcessedResult> {
  const prefix: B11Prefix = tool === 'add-border' ? 'BORDER' : tool === 'duotone' ? 'DUOTONE' : 'ALPHA'
  const suffix = tool === 'add-border' ? 'border' : tool === 'duotone' ? 'duotone' : 'alpha'
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError(`${prefix}-1004` as const, `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    let result: ReturnType<typeof addBorderPixels> | ReturnType<typeof duotonePixels> | ReturnType<typeof extractAlphaMask>
    let meta: Record<string, unknown> = {}
    if (tool === 'add-border') {
      const { config } = normalizeBorderConfig(rawConfig)
      if (config.top + config.right + config.bottom + config.left === 0) throw new ToolkitError('BORDER-1001', 'set at least one border width')
      const decoded = await decodeFileToRgba(file)
      const outWidth = decoded.width + config.left + config.right
      const outHeight = decoded.height + config.top + config.bottom
      if (outWidth > MAX_TOOLKIT_EDGE || outHeight > MAX_TOOLKIT_EDGE || outWidth * outHeight > MAX_TOOLKIT_PIXELS) {
        throw new ToolkitError('BORDER-1004', `output exceeds ${MAX_TOOLKIT_EDGE}px edge or ${MAX_TOOLKIT_PIXELS} pixels`)
      }
      const out = addBorderPixels(decoded.data, decoded.width, decoded.height, config)
      result = out
      meta = { inputWidth: out.inputWidth, inputHeight: out.inputHeight, top: out.top, right: out.right, bottom: out.bottom, left: out.left, color: out.color, transparent: out.transparent, borderPixels: out.borderPixels }
    } else {
      const decoded = await decodeFileToRgba(file)
      if (tool === 'duotone') {
        const { config } = normalizeDuotoneConfig(rawConfig)
        const out = duotonePixels(decoded.data, decoded.width, decoded.height, config)
        result = out
        meta = { shadow: out.shadow, highlight: out.highlight, alphaPreserved: out.alphaPreserved }
      } else {
        normalizeAlphaExtractConfig(rawConfig)
        const out = extractAlphaMask(decoded.data, decoded.width, decoded.height)
        result = out
        meta = { transparentPixels: out.transparentPixels, partialPixels: out.partialPixels, opaquePixels: out.opaquePixels }
      }
    }
    const rawBlob = await rgbaToBlob(result.data, result.width, result.height, 'image/png')
    const sanitized = stripPngMetadata(new Uint8Array(await rawBlob.arrayBuffer()))
    const blob = new Blob([sanitized], { type: 'image/png' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-${suffix}.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: result.width,
      height: result.height,
      blob,
      totalPixels: result.totalPixels,
      ...meta,
    }
  } catch (error) {
    throw asToolkitError(error, (tool === 'add-border' ? 'border' : tool === 'duotone' ? 'duotone' : 'alpha') as ToolkitTool)
  }
}
