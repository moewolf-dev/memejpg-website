/**
 * Real browser wiring for the injected adapters.
 *
 * Everything here is thin glue over platform APIs; all decisions live in the
 * pure modules (`capabilities`, `decode`, `encode`, `write`). Keeping it thin is
 * deliberate: this file is the only part that cannot be unit tested in Node, so
 * it is covered by Playwright instead.
 */

import type { DecodeAdapters, DecodeSource, DecodedBitmap } from './decode'
import type { EncodeAdapters } from './encode'
import { detectBrowserEnvironment, detectCapabilities, type Capabilities } from './capabilities'
import type { EncodedFile } from '../tasks/executor'

export interface CanvasLike {
  width: number
  height: number
  getContext(id: '2d'): unknown
  convertToBlob?(options: { type: string; quality?: number }): Promise<Blob>
  toBlob?(callback: (blob: Blob | null) => void, type: string, quality?: number): void
}

export interface CanvasEnvironment {
  createCanvas: (width: number, height: number) => CanvasLike
}

/** OffscreenCanvas when available (also works inside a Worker), else a DOM canvas. */
export function createCanvasEnvironment(): CanvasEnvironment {
  return {
    createCanvas(width, height) {
      const scope = globalThis as unknown as {
        OffscreenCanvas?: new (w: number, h: number) => CanvasLike
      }
      if (typeof scope.OffscreenCanvas === 'function') {
        return new scope.OffscreenCanvas(width, height)
      }
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      return canvas as unknown as CanvasLike
    },
  }
}

export function probeCapabilities(): Capabilities {
  return detectCapabilities(detectBrowserEnvironment())
}

/** `createImageBitmap` path: single decode, explicit target size. */
function createBitmapAdapter(): DecodeAdapters['bitmap'] {
  if (typeof globalThis.createImageBitmap !== 'function') return undefined

  return async function decodeBitmap(
    source: DecodeSource,
    target: { width: number; height: number },
  ): Promise<DecodedBitmap> {
    const bitmap = await globalThis.createImageBitmap(source.blob, {
      resizeWidth: target.width,
      resizeHeight: target.height,
      resizeQuality: 'high',
      // Modern engines honour this; older ones ignore it and stay consistent
      // with <img>, which also auto-applies EXIF.
      imageOrientation: 'from-image',
    })
    return { image: bitmap, width: bitmap.width, height: bitmap.height }
  }
}

/**
 * `<img>` + canvas path: needed for SVG (createImageBitmap rasterises it
 * inconsistently) and for browsers without createImageBitmap.
 */
function createImageAdapter(env: CanvasEnvironment): DecodeAdapters['image'] {
  return async function decodeImage(
    source: DecodeSource,
    target: { width: number; height: number },
  ): Promise<DecodedBitmap> {
    const url = URL.createObjectURL(source.blob)
    try {
      const image = new Image()
      image.decoding = 'async'
      image.src = url
      await image.decode()

      const canvas = env.createCanvas(target.width, target.height)
      const context = canvas.getContext('2d') as CanvasRenderingContext2D | null
      if (!context) throw new Error('2d context unavailable')

      // contain-fit: never distort the source, letterbox the rest.
      const scale = Math.min(target.width / image.naturalWidth, target.height / image.naturalHeight)
      const width = Math.max(1, Math.round(image.naturalWidth * scale))
      const height = Math.max(1, Math.round(image.naturalHeight * scale))
      context.drawImage(image, 0, 0, width, height)
      return { image: canvas, width: target.width, height: target.height }
    } finally {
      URL.revokeObjectURL(url)
    }
  }
}

export function createRealDecodeAdapters(env: CanvasEnvironment): DecodeAdapters {
  return {
    bitmap: createBitmapAdapter(),
    image: createImageAdapter(env),
    // `<img>` is the cheapest way to learn natural dimensions without decoding
    // at full resolution into a bitmap we would throw away.
    measure: async (source) => {
      const url = URL.createObjectURL(source.blob)
      try {
        const image = new Image()
        image.decoding = 'async'
        image.src = url
        await image.decode()
        return { width: image.naturalWidth, height: image.naturalHeight }
      } finally {
        URL.revokeObjectURL(url)
      }
    },
  }
}

/** Draws a canvas onto an opaque colour and returns the new canvas. */
function flattenOnto(canvas: CanvasLike, color: string): CanvasLike {
  const width = Math.max(1, canvas.width ?? 0)
  const height = Math.max(1, canvas.height ?? 0)

  const createTarget = (): CanvasLike | null => {
    if (typeof OffscreenCanvas !== 'undefined') {
      try {
        return new OffscreenCanvas(width, height) as unknown as CanvasLike
      } catch {
        // Fall through to a DOM canvas.
      }
    }
    if (typeof document === 'undefined') return null
    return Object.assign(document.createElement('canvas'), { width, height }) as unknown as CanvasLike
  }

  const contextFor = (target: CanvasLike | null) =>
    (target?.getContext('2d') ?? null) as
      | { fillStyle: string; fillRect: (x: number, y: number, w: number, h: number) => void; drawImage: (...args: unknown[]) => void }
      | null

  let target = createTarget()
  let context = contextFor(target)

  // A missing OffscreenCanvas context must not fall back to the transparent source:
  // that would silently encode a black background, the exact bug this function fixes.
  if (!context && target && typeof document !== 'undefined') {
    target = Object.assign(document.createElement('canvas'), { width, height }) as unknown as CanvasLike
    context = contextFor(target)
  }

  if (!context || !target) {
    throw new Error('cannot flatten: no 2d context available')
  }

  context.fillStyle = color
  context.fillRect(0, 0, width, height)
  context.drawImage(canvas, 0, 0)
  return target
}

/** `convertToBlob` / `toBlob` behind one promise. */
export function createRealEncodeAdapters(capabilities: Capabilities): EncodeAdapters {
  return {
    supportsMime(mime) {
      return (
        mime === 'image/png' ||
        (mime === 'image/jpeg' && capabilities.encodable['image/jpeg']) ||
        (mime === 'image/webp' && capabilities.encodable['image/webp'])
      )
    },
    async encode(handle, mime, quality, flattenColor) {
      const source = handle as CanvasLike
      // JPEG has no alpha: composite onto an explicit colour so every browser
      // produces the same result instead of black or white transparency.
      const canvas = flattenColor ? flattenOnto(source, flattenColor) : source
      const options = quality === undefined ? { type: mime } : { type: mime, quality }

      if (canvas.convertToBlob) return canvas.convertToBlob(options)
        // Bind first: narrowing on `canvas.toBlob` is lost inside the callback.
      const toBlob = canvas.toBlob?.bind(canvas)
      if (toBlob) {
        return await new Promise<Blob>((resolve, reject) => {
          toBlob((blob) => (blob ? resolve(blob) : reject(new Error('toBlob returned null'))), mime, quality)
        })
      }
      throw new Error('canvas cannot encode')
    },
  }
}

/**
 * Anchor-click download. The object URL is revoked on the next task so Safari
 * has time to start the download.
 */
export function createDownloadAdapter(): (file: EncodedFile) => Promise<void> {
  return async function download(file) {
    const blob = new Blob([file.bytes as unknown as BlobPart], { type: file.mime })
    const url = URL.createObjectURL(blob)
    try {
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = file.name
      anchor.rel = 'noopener'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      await new Promise((resolve) => setTimeout(resolve, 0))
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    }
  }
}
