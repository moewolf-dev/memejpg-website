import { hexToRgb } from '../core/color'
import { asToolkitError, ToolkitError } from '../core/errors'
import { stripPngMetadata } from '../core/png'
import { buildPwaManifest, normalizePwaIconsConfig, pwaIconPlan, pwaMaskableLayout, type PwaIconsConfig, type PwaManifest } from '../core/pwa-icons'
import { baseName, buildZipBlob, decodeFileToRgba, MAX_TOOLKIT_FILE_BYTES, uniqueName } from './image-io'

export { DEFAULT_PWA_ICONS_CONFIG, normalizePwaIconsConfig } from '../core/pwa-icons'

export interface PwaIconFile {
  src: string
  sizes: string
  purpose: 'any' | 'maskable'
  width: number
  height: number
  bytes: number
}

export interface PwaIconsProcessedResult {
  id: string
  name: string
  mime: string
  bytes: number
  width: number
  height: number
  blob: Blob
  maskable: boolean
  background: string
  iconCount: number
  icons: PwaIconFile[]
  manifest: PwaManifest
  notIco: boolean
}

async function canvasPng(canvas: HTMLCanvasElement): Promise<Blob> {
  const raw = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!raw) throw new ToolkitError('PWA-1002', 'browser could not encode PNG')
  const sanitized = stripPngMetadata(new Uint8Array(await raw.arrayBuffer()))
  return new Blob([sanitized], { type: 'image/png' })
}

export async function processPwaIconsFile(
  file: File,
  rawConfig: unknown,
  options: { id: string; usedNames: Set<string> },
): Promise<PwaIconsProcessedResult> {
  try {
    if (file.size > MAX_TOOLKIT_FILE_BYTES) {
      throw new ToolkitError('PWA-1004', `${file.name} is larger than ${Math.round(MAX_TOOLKIT_FILE_BYTES / 1024 / 1024)} MB`)
    }
    const { config }: { config: PwaIconsConfig } = normalizePwaIconsConfig(rawConfig)
    const decoded = await decodeFileToRgba(file)
    const source = document.createElement('canvas')
    source.width = decoded.width
    source.height = decoded.height
    const sourceContext = source.getContext('2d')
    if (!sourceContext) throw new ToolkitError('PWA-1002', 'canvas is unavailable')
    sourceContext.putImageData(new ImageData(new Uint8ClampedArray(decoded.data), decoded.width, decoded.height), 0, 0)
    const cropSize = Math.min(decoded.width, decoded.height)
    const cropX = Math.floor((decoded.width - cropSize) / 2)
    const cropY = Math.floor((decoded.height - cropSize) / 2)
    const entries: Array<{ name: string; blob: Blob }> = []
    const icons: PwaIconFile[] = []
    for (const item of pwaIconPlan(config)) {
      const canvas = document.createElement('canvas')
      canvas.width = item.size
      canvas.height = item.size
      const context = canvas.getContext('2d')
      if (!context) throw new ToolkitError('PWA-1002', 'canvas is unavailable')
      context.imageSmoothingEnabled = true
      context.imageSmoothingQuality = 'high'
      if (item.purpose === 'maskable') {
        context.fillStyle = `rgb(${hexToRgb(config.background).join(',')})`
        context.fillRect(0, 0, item.size, item.size)
        const { inset, inner } = pwaMaskableLayout(item.size)
        context.drawImage(source, cropX, cropY, cropSize, cropSize, inset, inset, inner, inner)
      } else {
        context.clearRect(0, 0, item.size, item.size)
        context.drawImage(source, cropX, cropY, cropSize, cropSize, 0, 0, item.size, item.size)
      }
      const blob = await canvasPng(canvas)
      entries.push({ name: item.src, blob })
      icons.push({ src: item.src, sizes: `${item.size}x${item.size}`, purpose: item.purpose, width: item.size, height: item.size, bytes: blob.size })
    }
    const manifest = buildPwaManifest(baseName(file.name), config)
    entries.push({ name: 'manifest.json', blob: new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' }) })
    const zip = await buildZipBlob(entries)
    const zipName = uniqueName(`${baseName(file.name) || 'icons'}-pwa-icons.zip`, options.usedNames)
    return {
      id: options.id,
      name: zipName,
      mime: 'application/zip',
      bytes: zip.size,
      width: 512,
      height: 512,
      blob: zip,
      maskable: config.maskable,
      background: config.background,
      iconCount: icons.length,
      icons,
      manifest,
      notIco: true,
    }
  } catch (error) {
    throw asToolkitError(error, 'pwa')
  }
}
