import { asToolkitError, ToolkitError } from '../core/errors'
import { stripPngMetadata } from '../core/png'
import { normalizeWatermarkConfig, watermarkPlacements, type WatermarkConfig } from '../core/watermark'
import { baseName, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, rgbaToBlob, uniqueName } from './image-io'

export { DEFAULT_WATERMARK_CONFIG, normalizeWatermarkConfig } from '../core/watermark'

export const MAX_WATERMARK_IMAGE_BYTES = 16 * 1024 * 1024

export interface WatermarkProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  config: WatermarkConfig
  placements: number
}

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  return canvas
}

function rotatedSize(width: number, height: number, radians: number): { width: number; height: number } {
  const cos = Math.abs(Math.cos(radians))
  const sin = Math.abs(Math.sin(radians))
  return {
    width: Math.max(1, Math.ceil(width * cos + height * sin - 1e-9)),
    height: Math.max(1, Math.ceil(width * sin + height * cos - 1e-9)),
  }
}

async function textStamp(config: WatermarkConfig): Promise<HTMLCanvasElement> {
  const font = `${config.fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`
  const measureCanvas = createCanvas(1, 1)
  const measureCtx = measureCanvas.getContext('2d')
  if (!measureCtx) throw new ToolkitError('WATERMARK-1002', 'canvas is unavailable')
  measureCtx.font = font
  const metrics = measureCtx.measureText(config.text)
  const padding = Math.max(4, Math.round(config.fontSize * 0.2))
  const baseWidth = Math.max(1, Math.ceil(metrics.width) + padding * 2)
  const baseHeight = Math.max(1, Math.ceil(config.fontSize * 1.25) + padding * 2)
  const radians = (config.rotation * Math.PI) / 180
  const size = rotatedSize(baseWidth, baseHeight, radians)
  const stamp = createCanvas(size.width, size.height)
  const ctx = stamp.getContext('2d')
  if (!ctx) throw new ToolkitError('WATERMARK-1002', 'canvas is unavailable')
  ctx.translate(size.width / 2, size.height / 2)
  ctx.rotate(radians)
  ctx.globalAlpha = config.opacity / 100
  ctx.fillStyle = config.color
  ctx.font = font
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(config.text, 0, 0)
  return stamp
}

async function imageStamp(config: WatermarkConfig, sourceWidth: number, watermarkImage: File): Promise<HTMLCanvasElement> {
  const logo = await decodeFileToRgba(watermarkImage)
  const targetWidth = Math.max(1, Math.round((sourceWidth * config.scale) / 100))
  const targetHeight = Math.max(1, Math.round((targetWidth * logo.height) / logo.width))
  const source = createCanvas(logo.width, logo.height)
  const sourceCtx = source.getContext('2d')
  if (!sourceCtx) throw new ToolkitError('WATERMARK-1002', 'canvas is unavailable')
  sourceCtx.putImageData(new ImageData(new Uint8ClampedArray(logo.data), logo.width, logo.height), 0, 0)
  const scaled = createCanvas(targetWidth, targetHeight)
  const scaledCtx = scaled.getContext('2d')
  if (!scaledCtx) throw new ToolkitError('WATERMARK-1002', 'canvas is unavailable')
  scaledCtx.imageSmoothingEnabled = true
  scaledCtx.drawImage(source, 0, 0, targetWidth, targetHeight)
  const radians = (config.rotation * Math.PI) / 180
  const size = rotatedSize(targetWidth, targetHeight, radians)
  const stamp = createCanvas(size.width, size.height)
  const ctx = stamp.getContext('2d')
  if (!ctx) throw new ToolkitError('WATERMARK-1002', 'canvas is unavailable')
  ctx.translate(size.width / 2, size.height / 2)
  ctx.rotate(radians)
  ctx.globalAlpha = config.opacity / 100
  ctx.drawImage(scaled, -targetWidth / 2, -targetHeight / 2)
  return stamp
}

export async function processWatermarkFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string>; watermarkImage?: File | null },
): Promise<WatermarkProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('WATERMARK-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config } = normalizeWatermarkConfig(rawConfig)
    if (config.type === 'text' && config.text === '') throw new ToolkitError('WATERMARK-1008', 'enter watermark text')
    if (config.type === 'image') {
      if (!options.watermarkImage) throw new ToolkitError('WATERMARK-1008', 'select a watermark image')
      if (options.watermarkImage.size > MAX_WATERMARK_IMAGE_BYTES) {
        throw new ToolkitError('WATERMARK-1004', `watermark image is larger than ${Math.round(MAX_WATERMARK_IMAGE_BYTES / 1024 / 1024)} MB`)
      }
    }
    const decoded = await decodeFileToRgba(file)
    const main = createCanvas(decoded.width, decoded.height)
    const ctx = main.getContext('2d')
    if (!ctx) throw new ToolkitError('WATERMARK-1002', 'canvas is unavailable')
    ctx.putImageData(new ImageData(new Uint8ClampedArray(decoded.data), decoded.width, decoded.height), 0, 0)
    const stamp =
      config.type === 'text'
        ? await textStamp(config)
        : await imageStamp(config, decoded.width, options.watermarkImage as File)
    const placements = watermarkPlacements(decoded.width, decoded.height, stamp.width, stamp.height, config)
    for (const point of placements) ctx.drawImage(stamp, point.x, point.y)
    const output = ctx.getImageData(0, 0, decoded.width, decoded.height).data
    const rawBlob = await rgbaToBlob(output, decoded.width, decoded.height, 'image/png')
    const sanitized = stripPngMetadata(new Uint8Array(await rawBlob.arrayBuffer()))
    const blob = new Blob([sanitized], { type: 'image/png' })
    return {
      id: options.id,
      name: uniqueName(`${baseName(file.name)}-watermarked.png`, options.usedNames),
      mime: 'image/png',
      bytes: blob.size,
      width: decoded.width,
      height: decoded.height,
      blob,
      config,
      placements: placements.length,
    }
  } catch (error) {
    throw asToolkitError(error, 'watermark')
  }
}
