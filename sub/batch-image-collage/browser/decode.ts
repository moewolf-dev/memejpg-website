/**
 * Decoding adapter (C-06 / C-14 / C-19).
 *
 * Decides *which* decode path to use and enforces the limits; the actual bitmap
 * work is injected so this file stays testable:
 *
 * - `bitmap`  → `createImageBitmap` with `resizeWidth/Height` (fast path)
 * - `image`   → `<img>` + canvas fallback (SVG, old Safari, exotic files)
 * - missing both → a stable COL-1002 error instead of a blank canvas
 */

import type { ErrorCode } from '../data/error-codes'
import type { DecodeRequest, EncodedFile } from '../tasks/executor'
import type { RenderImage } from '../core/render/collage'
import { usesFirstFrameOnly, type InputFormat } from '../core/formats'
import { MAX_EDGE } from '../core/limits'
import { orientationTransform, type Orientation } from '../core/exif'

export interface DecodeSource {
  id: string
  blob: Blob
  /** First bytes, used for EXIF and signature checks. */
  bytes?: Uint8Array
  format: InputFormat
  name: string
}

export interface DecodedBitmap {
  image: unknown
  width: number
  height: number
}

export type DecodePathKind = 'bitmap' | 'image-fallback'

export interface DecodeAdapters {
  /** Preferred path: createImageBitmap with an explicit target size. */
  bitmap?: (source: DecodeSource, target: { width: number; height: number }, orientation: Orientation | null) => Promise<DecodedBitmap>
  /** Fallback path for SVG and browsers without createImageBitmap. */
  image?: (source: DecodeSource, target: { width: number; height: number }, orientation: Orientation | null) => Promise<DecodedBitmap>
  /** Reads EXIF orientation; omitted means "assume upright". */
  orientation?: (bytes?: Uint8Array) => Orientation | null
  /** Natural dimensions, used to pick a non-distorting decode size. */
  measure?: (source: DecodeSource) => Promise<{ width: number; height: number }>
}

export class DecodeError extends Error {
  readonly code: ErrorCode

  constructor(code: ErrorCode, message: string) {
    super(message)
    this.name = 'DecodeError'
    this.code = code
  }
}

export interface DecodeResult extends RenderImage {
  path: DecodePathKind
  orientation: Orientation
  firstFrameOnly: boolean
  /** True when the source had to be scaled down to respect the ceiling. */
  downgraded: boolean
}

export function createDecoder(
  sources: Map<string, DecodeSource>,
  adapters: DecodeAdapters,
): (request: DecodeRequest) => Promise<DecodeResult> {
  if (!adapters.bitmap && !adapters.image) {
    throw new Error('createDecoder requires at least one decode adapter')
  }

  return async function decode(request: DecodeRequest): Promise<DecodeResult> {
    const source = sources.get(request.candidateId)
    if (!source) throw new DecodeError('COL-1002', `unknown input: ${request.candidateId}`)

    const target = clampTarget(request.targetWidth, request.targetHeight)
    const orientation = adapters.orientation?.(source.bytes) ?? 1
    const firstFrameOnly = usesFirstFrameOnly(source.format)

    const errors: string[] = []

    // SVG always goes through the <img> path: createImageBitmap rasterises SVG
    // inconsistently across engines, and we need the sanitised data URL anyway.
    const preferBitmap = source.format !== 'svg'

    if (preferBitmap && adapters.bitmap) {
      try {
        const decoded = await adapters.bitmap(source, target, orientation)
        return finish(decoded, 'bitmap', orientation, firstFrameOnly, target)
      } catch (error) {
        errors.push(`bitmap: ${describe(error)}`)
      }
    }

    if (adapters.image) {
      try {
        const decoded = await adapters.image(source, target, orientation)
        return finish(decoded, 'image-fallback', orientation, firstFrameOnly, target)
      } catch (error) {
        errors.push(`image: ${describe(error)}`)
      }
    }

    throw new DecodeError('COL-1002', `decode failed (${errors.join('; ') || 'no adapter'})`)
  }
}

function finish(
  decoded: DecodedBitmap,
  path: DecodePathKind,
  orientation: Orientation,
  firstFrameOnly: boolean,
  target: { width: number; height: number },
): DecodeResult {
  const width = Math.max(1, Math.round(decoded.width))
  const height = Math.max(1, Math.round(decoded.height))
  return {
    bitmap: decoded.image,
    width,
    height,
    path,
    orientation,
    firstFrameOnly,
    downgraded: width < target.width || height < target.height,
  }
}

function describe(error: unknown): string {
  if (error instanceof Error) return error.message
  return String(error)
}

/** Defensive clamp: a caller must never ask for a bitmap above the ceiling. */
export function clampTarget(width: number, height: number): { width: number; height: number } {
  const safeWidth = Math.max(1, Math.min(MAX_EDGE, Math.round(finite(width))))
  const safeHeight = Math.max(1, Math.min(MAX_EDGE, Math.round(finite(height))))
  return { width: safeWidth, height: safeHeight }
}



function finite(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 1
}

/** Orientation helper re-exported so adapters can apply the transform. */
export function orientationFor(bytes?: Uint8Array, reader?: (bytes: Uint8Array) => Orientation | null): Orientation {
  if (!bytes || !reader) return 1
  return reader(bytes) ?? 1
}

export { orientationTransform }

/** Convenience: an EncodedFile is not produced here, but the type is shared. */
export type { EncodedFile }
