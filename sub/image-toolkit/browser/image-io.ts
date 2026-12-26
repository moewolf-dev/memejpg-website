import { zipStore } from '../../../src/lib/zip-store'
import { ToolkitError } from '../core/errors'

export const MAX_TOOLKIT_FILES = 20
export const MAX_TOOLKIT_FILE_BYTES = 64 * 1024 * 1024
export const MAX_TOOLKIT_PIXELS = 16_777_216
export const MAX_TOOLKIT_EDGE = 8192
export const MAX_TOOLKIT_ZIP_BYTES = 300 * 1024 * 1024

export const ACCEPTED_RASTER_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'bmp']

export interface DecodedRgba {
  data: Uint8ClampedArray
  width: number
  height: number
}

function isFileLike(value: unknown): value is File {
  return typeof value === 'object' && value !== null && 'arrayBuffer' in value && 'size' in value && 'name' in value
}

export function isSupportedRasterFile(file: File): boolean {
  const type = (file.type || '').toLowerCase()
  if (type.startsWith('image/')) {
    // SVG can reference external resources in some engines; these tools accept rasters only.
    return type !== 'image/svg+xml'
  }
  const ext = file.name.toLowerCase().split('.').pop() ?? ''
  return ACCEPTED_RASTER_EXTENSIONS.includes(ext)
}

export function isJpegLike(name: string, type = ''): boolean {
  return /jpe?g/i.test(type) || /\.jpe?g$/i.test(name)
}

export async function readFileBytes(file: File, maxBytes = MAX_TOOLKIT_FILE_BYTES): Promise<Uint8Array> {
  if (file.size > maxBytes) {
    throw new ToolkitError('TRIM-1004', `${file.name} is larger than ${Math.round(maxBytes / 1024 / 1024)} MB`)
  }
  if (!isFileLike(file)) throw new ToolkitError('TRIM-1001', 'expected a File')
  try {
    return new Uint8Array(await file.arrayBuffer())
  } catch {
    throw new ToolkitError('TRIM-1002', `cannot read ${file.name}`)
  }
}

export async function decodeFileToRgba(
  file: File,
  orientation: 'from-image' | 'none' = 'from-image',
  limits?: { maxPixels?: number; maxEdge?: number },
): Promise<DecodedRgba & { rawOrientation: boolean }> {
  const maxPixels = limits?.maxPixels ?? MAX_TOOLKIT_PIXELS
  const maxEdge = limits?.maxEdge ?? MAX_TOOLKIT_EDGE
  if (typeof createImageBitmap !== 'function') throw new ToolkitError('TRIM-1002', 'this browser cannot decode images')
  let bitmap: ImageBitmap
  let rawOrientation = false
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: orientation } as ImageBitmapOptions)
    rawOrientation = orientation === 'none'
  } catch (firstError) {
    try {
      bitmap = await createImageBitmap(file)
    } catch {
      throw new ToolkitError('TRIM-1002', firstError instanceof Error ? firstError.message : 'decode failed')
    }
  }
  try {
    if (bitmap.width < 1 || bitmap.height < 1) throw new ToolkitError('TRIM-1002', 'empty image')
    if (bitmap.width * bitmap.height > maxPixels || Math.max(bitmap.width, bitmap.height) > maxEdge) {
      throw new ToolkitError('TRIM-1004', `image exceeds ${maxEdge}px edge or ${maxPixels} pixels`)
    }
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) throw new ToolkitError('TRIM-1002', 'canvas is unavailable')
    context.drawImage(bitmap, 0, 0)
    const imageData = context.getImageData(0, 0, bitmap.width, bitmap.height)
    return { data: imageData.data, width: bitmap.width, height: bitmap.height, rawOrientation }
  } finally {
    bitmap.close()
  }
}

export async function rgbaToBlob(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  mime: string,
  quality = 0.92,
): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new ToolkitError('TRIM-1002', 'canvas is unavailable')
  if (mime === 'image/jpeg') {
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, width, height)
  }
  const working = new ImageData(new Uint8ClampedArray(data), width, height)
  if (mime === 'image/jpeg') {
    const layer = document.createElement('canvas')
    layer.width = width
    layer.height = height
    const layerContext = layer.getContext('2d')
    if (!layerContext) throw new ToolkitError('TRIM-1002', 'canvas is unavailable')
    layerContext.putImageData(working, 0, 0)
    context.drawImage(layer, 0, 0)
  } else {
    context.putImageData(working, 0, 0)
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, quality))
  if (!blob) throw new ToolkitError('TRIM-1002', `browser could not encode ${mime}`)
  return blob
}

export function baseName(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(0, dot) : name
}

export function uniqueName(candidate: string, used: Set<string>): string {
  if (!used.has(candidate)) {
    used.add(candidate)
    return candidate
  }
  const dot = candidate.lastIndexOf('.')
  const stem = dot > 0 ? candidate.slice(0, dot) : candidate
  const ext = dot > 0 ? candidate.slice(dot) : ''
  let index = 1
  let next = `${stem} (${index})${ext}`
  while (used.has(next)) {
    index += 1
    next = `${stem} (${index})${ext}`
  }
  used.add(next)
  return next
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  // Keep the anchor detached. Chromium, Firefox and WebKit all honour the download
  // action on a detached anchor, while existing document-level analytics click
  // listeners never see this synthetic download click (so no GTM linkClick/beacon
  // request is caused by exporting a result). Verified in browser tests.
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

export async function buildZipBlob(entries: Array<{ name: string; blob: Blob }>): Promise<Blob> {
  if (entries.length === 0) throw new ToolkitError('TRIM-1002', 'nothing to archive')
  const total = entries.reduce((sum, entry) => sum + entry.blob.size, 0)
  if (total > MAX_TOOLKIT_ZIP_BYTES) throw new ToolkitError('TRIM-1004', 'ZIP would exceed 300 MB')
  const files: Record<string, Uint8Array> = {}
  const used = new Set<string>()
  for (const entry of entries) {
    const name = uniqueName(entry.name, used)
    files[name] = new Uint8Array(await entry.blob.arrayBuffer())
  }
  const data = zipStore(files)
  return new Blob([data], { type: 'application/zip' })
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

export function datedName(prefix: string, extension: string, date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${prefix}-${y}${m}${d}.${extension}`
}
