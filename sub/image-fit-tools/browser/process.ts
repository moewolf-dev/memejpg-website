/**
 * Browser-side decode → fit → encode pipeline.
 *
 * Photos are decoded one at a time at (at most) the size needed for the chosen
 * output. For oversized sources `planDecode` asks the browser to crop before
 * resizing, so a huge panorama or phone photo does not become a full-size canvas.
 */

import { drawGeometry, planDecode } from '../core/geometry'
import { FitError, asFitError } from '../core/errors'
import { checkOutputSize } from '../core/limits'
import { readRasterMetadata, type ImageMetadata } from '../core/image-metadata'
import { outputName } from '../core/naming'
import type { FitConfig, ProcessedFile } from '../core/types'

const HEAD_BYTES = 512 * 1024
const PROBE_WIDTH = 256
const SUPPORTED = new Set(['png', 'jpeg', 'webp', 'gif', 'apng', 'avif', 'bmp', 'svg'])

interface PreparedSource extends ImageMetadata {
  id: string
  name: string
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, mime, quality))
}

function loadImageElement(source: Blob): Promise<{ image: HTMLImageElement; revoke: () => void }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(source)
    const image = new Image()
    image.decoding = 'async'
    image.onload = () => resolve({ image, revoke: () => URL.revokeObjectURL(url) })
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('image element failed to decode'))
    }
    image.src = url
  })
}

function parseSvgViewBox(text: string): { width: number; height: number } | null {
  const openTag = /<svg\b[^>]*>/i.exec(text)?.[0] ?? ''
  const viewBox = /\bviewBox\s*=\s*["']\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)\s*["']/i.exec(openTag)
  if (viewBox) {
    const width = Number(viewBox[3])
    const height = Number(viewBox[4])
    if (width > 0 && height > 0) return { width, height }
  }
  const widthAttr = /\bwidth\s*=\s*["']([\d.]+)(?:px)?["']/i.exec(openTag)
  const heightAttr = /\bheight\s*=\s*["']([\d.]+)(?:px)?["']/i.exec(openTag)
  if (widthAttr && heightAttr) {
    const width = Number(widthAttr[1])
    const height = Number(heightAttr[1])
    if (width > 0 && height > 0) return { width, height }
  }
  return null
}

async function probeWithBitmap(file: Blob): Promise<{ width: number; height: number }> {
  if (typeof createImageBitmap !== 'function') throw new Error('createImageBitmap unavailable')
  const bitmap = await createImageBitmap(file, {
    resizeWidth: PROBE_WIDTH,
    resizeQuality: 'low',
    imageOrientation: 'from-image',
  } as ImageBitmapOptions)
  try {
    return { width: bitmap.width, height: bitmap.height }
  } finally {
    bitmap.close()
  }
}

export async function prepareSource(file: File, id: string): Promise<PreparedSource> {
  let metadata: ImageMetadata | null = null
  let detectedFormat: ImageMetadata['format'] = 'unknown'
  try {
    const head = new Uint8Array(await file.slice(0, HEAD_BYTES).arrayBuffer())
    metadata = readRasterMetadata(head)
    if (metadata) detectedFormat = metadata.format
    if (metadata?.format === 'svg') {
      const text = await file.slice(0, 64 * 1024).text()
      const size = parseSvgViewBox(text)
      if (size) metadata = { ...metadata, ...size }
      else metadata = null
    }
  } catch {
    metadata = null
  }

  if (metadata) {
    if (!SUPPORTED.has(metadata.format)) throw new FitError('FIT-1003', `unsupported format: ${metadata.format}`)
    if (metadata.width < 1 || metadata.height < 1) throw new FitError('FIT-1001', 'invalid source dimensions')
    return { ...metadata, id, name: file.name }
  }

  // AVIF, SVG without explicit dimensions, and browser-specific formats: use a
  // tiny probe so we still avoid a full-resolution decode just to find the size.
  try {
    const probed = await probeWithBitmap(file)
    if (probed.width < 1 || probed.height < 1) throw new Error('empty probe')
    const format = SUPPORTED.has(detectedFormat) ? detectedFormat : 'png'
    return { format, width: probed.width, height: probed.height, orientation: 1, id, name: file.name }
  } catch {
    // SVG can fail createImageBitmap in some engines; the image element knows
    // its natural size after loading. This path is never used for huge rasters.
    if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
      try {
        const loaded = await loadImageElement(file)
        try {
          const width = loaded.image.naturalWidth || loaded.image.width
          const height = loaded.image.naturalHeight || loaded.image.height
          if (width > 0 && height > 0) {
            return { format: 'svg', width, height, orientation: 1, id, name: file.name }
          }
        } finally {
          loaded.revoke()
        }
      } catch {
        // fall through to the stable error below
      }
    }
    throw new FitError('FIT-1003', `cannot read ${file.name} as an image`)
  }
}

async function decode(
  source: Blob,
  prepared: PreparedSource,
  config: FitConfig,
): Promise<{ bitmap: CanvasImageSource; revoke?: () => void; preCropped: boolean }> {
  const plan = planDecode(prepared.width, prepared.height, config.width, config.height, config.fit)

  if (prepared.format === 'svg') {
    const loaded = await loadImageElement(source)
    return { bitmap: loaded.image, revoke: loaded.revoke, preCropped: false }
  }

  try {
    if (plan.mode === 'crop' && plan.crop) {
      const bitmap = await createImageBitmap(
        source,
        plan.crop.x,
        plan.crop.y,
        plan.crop.width,
        plan.crop.height,
        {
          resizeWidth: plan.resizeWidth,
          resizeHeight: plan.resizeHeight,
          resizeQuality: 'high',
          imageOrientation: 'from-image',
        } as ImageBitmapOptions,
      )
      return { bitmap, preCropped: true }
    }
    const bitmap = await createImageBitmap(source, {
      resizeWidth: plan.resizeWidth,
      resizeHeight: plan.resizeHeight,
      resizeQuality: 'high',
      imageOrientation: 'from-image',
    } as ImageBitmapOptions)
    return { bitmap, preCropped: false }
  } catch (bitmapError) {
    // Last-resort compatibility path for browsers that reject resize options.
    // It decodes the whole image, so it is not the primary path for huge files.
    try {
      return { bitmap: await createImageBitmap(source), preCropped: false }
    } catch {
      try {
        const loaded = await loadImageElement(source)
        return { bitmap: loaded.image, revoke: loaded.revoke, preCropped: false }
      } catch {
        throw new FitError('FIT-1002', `could not decode ${prepared.name}: ${String(bitmapError)}`)
      }
    }
  }
}

export interface ProcessPhotoOptions {
  id?: string
  usedNames?: Set<string>
}

export async function processPhoto(
  file: File,
  config: FitConfig,
  options: ProcessPhotoOptions = {},
): Promise<ProcessedFile> {
  const id = options.id ?? `photo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const prepared = await prepareSource(file, id)
  const sizeCheck = checkOutputSize(config.width, config.height)
  if (!sizeCheck.ok) throw new FitError('FIT-1004', 'output size exceeds the supported limit')

  let bitmap: CanvasImageSource | null = null
  let revoke: (() => void) | null = null
  try {
    const decoded = await decode(file, prepared, config)
    bitmap = decoded.bitmap
    revoke = decoded.revoke ?? null
    const preCropped = decoded.preCropped

    const canvas = document.createElement('canvas')
    canvas.width = config.width
    canvas.height = config.height
    const context = canvas.getContext('2d')
    if (!context) throw new FitError('FIT-1005', '2D canvas is unavailable')
    context.imageSmoothingEnabled = true
    context.imageSmoothingQuality = 'high'

    // PNG may keep transparent padding for either fit mode; JPEG always fills
    // because it has no alpha channel.
    const opaque = config.format === 'image/jpeg' || !config.transparent
    if (opaque) {
      context.fillStyle = config.background
      context.fillRect(0, 0, config.width, config.height)
    }

    // A browser-side crop already produced exactly the target frame. Every other
    // path (SVG, a resized decode, or the full-size compatibility fallback) still
    // needs the geometry pass: an uncropped bitmap must never be stretched into
    // the output frame.
    if (preCropped) {
      context.drawImage(bitmap, 0, 0, config.width, config.height)
    } else {
      const bitmapWidth =
        bitmap instanceof HTMLImageElement ? bitmap.naturalWidth : (bitmap as ImageBitmap).width
      const bitmapHeight =
        bitmap instanceof HTMLImageElement ? bitmap.naturalHeight : (bitmap as ImageBitmap).height
      const geometry = drawGeometry(bitmapWidth, bitmapHeight, config.width, config.height, config.fit)
      context.drawImage(
        bitmap,
        geometry.sx,
        geometry.sy,
        geometry.sw,
        geometry.sh,
        geometry.dx,
        geometry.dy,
        geometry.dw,
        geometry.dh,
      )
    }

    const blob = await canvasToBlob(canvas, config.format, config.quality)
    if (!blob || blob.size === 0 || blob.type !== config.format) {
      throw new FitError('FIT-1005', `the browser could not encode ${config.format}`)
    }

    const name = outputName({
      sourceName: file.name,
      presetId: config.presetId,
      width: config.width,
      height: config.height,
      mime: config.format,
      used: options.usedNames,
    })
    return {
      id,
      sourceName: file.name,
      name,
      mime: config.format,
      width: config.width,
      height: config.height,
      bytes: blob.size,
      blob,
    }
  } catch (error) {
    throw asFitError(error)
  } finally {
    if (bitmap instanceof ImageBitmap) bitmap.close()
    if (revoke) revoke()
  }
}
