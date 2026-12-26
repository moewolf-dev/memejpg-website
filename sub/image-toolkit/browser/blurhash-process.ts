import { decodeBlurhash, encodeBlurhash, normalizeBlurhashConfig, type BlurhashConfig } from '../core/blurhash'
import { asToolkitError, ToolkitError } from '../core/errors'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, rgbaToBlob, uniqueName } from './image-io'

export { DEFAULT_BLURHASH_CONFIG, normalizeBlurhashConfig } from '../core/blurhash'

export interface BlurhashProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  textBlob: Blob
  blurhash: string
  componentX: number
  componentY: number
  previewWidth: number
  previewHeight: number
}

const SAMPLE_EDGE = 64

function downscale(data: Uint8ClampedArray, width: number, height: number): { data: Uint8ClampedArray; width: number; height: number } {
  if (width <= SAMPLE_EDGE && height <= SAMPLE_EDGE) return { data, width, height }
  const scale = SAMPLE_EDGE / Math.max(width, height)
  const targetW = Math.max(1, Math.round(width * scale))
  const targetH = Math.max(1, Math.round(height * scale))
  const source = document.createElement('canvas')
  source.width = width
  source.height = height
  const sourceCtx = source.getContext('2d')
  const target = document.createElement('canvas')
  target.width = targetW
  target.height = targetH
  const targetCtx = target.getContext('2d')
  if (!sourceCtx || !targetCtx) throw new ToolkitError('BLUR-1002', 'canvas is unavailable')
  sourceCtx.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0)
  targetCtx.drawImage(source, 0, 0, targetW, targetH)
  return { data: targetCtx.getImageData(0, 0, targetW, targetH).data, width: targetW, height: targetH }
}

export async function processBlurhashFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<BlurhashProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('BLUR-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config }: { config: BlurhashConfig } = normalizeBlurhashConfig(rawConfig)
    const decoded = await decodeFileToRgba(file)
    const sample = downscale(decoded.data, decoded.width, decoded.height)
    const blurhash = encodeBlurhash(sample.data, sample.width, sample.height, config.componentX, config.componentY)
    const previewEdge = 32
    const previewWidth = decoded.width >= decoded.height ? previewEdge : Math.max(1, Math.round((previewEdge * decoded.width) / decoded.height))
    const previewHeight = decoded.width >= decoded.height ? Math.max(1, Math.round((previewEdge * decoded.height) / decoded.width)) : previewEdge
    const previewPixels = decodeBlurhash(blurhash, previewWidth, previewHeight)
    const previewBlob = await rgbaToBlob(previewPixels, previewWidth, previewHeight, 'image/png')
    const textBlob = new Blob([blurhash], { type: 'text/plain;charset=utf-8' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-blurhash.txt`, options.usedNames),
      mime: 'text/plain',
      bytes: textBlob.size,
      width: decoded.width,
      height: decoded.height,
      blob: previewBlob,
      textBlob,
      blurhash,
      componentX: config.componentX,
      componentY: config.componentY,
      previewWidth,
      previewHeight,
    }
  } catch (error) {
    throw asToolkitError(error, 'blur')
  }
}
