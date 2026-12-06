/**
 * Encoding adapter (G-01 / G-05).
 *
 * Browsers lie about encoding: asking for `image/webp` on an old Safari silently
 * returns a PNG blob. We therefore verify the produced blob's MIME instead of
 * trusting the request, and fail with COL-4003 before a mislabelled file reaches
 * the user's disk.
 */

import type { ErrorCode } from '../data/error-codes'
import type { EncodeRequest, EncodedFile } from '../tasks/executor'
import { formatFileName } from '../core/naming'
import { buildFileName, ensureUniqueName, extensionFor } from './filename'

export interface EncodeAdapters {
  /** Probed once at startup, not per file. */
  supportsMime(mime: string): boolean
  /** Typically `canvas.convertToBlob({ type, quality })`. */
  encode(handle: unknown, mime: string, quality?: number, flattenColor?: string): Promise<Blob>
}

export interface EncoderOptions {
  layoutId: string
  presetId?: string
  /** Prefix for the file name (job date or user template). */
  prefix?: string
  /** Full filename template; takes precedence over the legacy default naming. */
  pattern?: string
  /** Job id, available to the template as `{job}`. */
  jobId?: string
  /** How many outputs the batch will produce, for `{total}`. */
  total?: number
}

export class EncodeError extends Error {
  readonly code: ErrorCode

  constructor(code: ErrorCode, message: string) {
    super(message)
    this.name = 'EncodeError'
    this.code = code
  }
}

const DEFAULT_QUALITY: Record<string, number | undefined> = {
  'image/png': undefined,
  'image/jpeg': 0.92,
  'image/webp': 0.9,
}

export function clampQuality(mime: string, quality?: number): number | undefined {
  if (mime === 'image/png') return undefined
  const fallback = DEFAULT_QUALITY[mime] ?? 0.9
  if (quality === undefined || !Number.isFinite(quality)) return fallback
  return Math.min(1, Math.max(0.01, quality))
}

export function createEncoder(
  adapters: EncodeAdapters,
  options: EncoderOptions,
): (handle: unknown, request: EncodeRequest) => Promise<EncodedFile> {
  const used = new Set<string>()
  let sequence = 0

  return async function encode(handle: unknown, request: EncodeRequest): Promise<EncodedFile> {
    if (!adapters.supportsMime(request.mime)) {
      throw new EncodeError('COL-4003', `cannot encode ${request.mime}`)
    }

    const quality = clampQuality(request.mime, request.quality)
    const blob = await adapters.encode(handle, request.mime, quality, request.flattenColor)

    // A mismatched type means the browser silently substituted another format.
    if (blob.type && blob.type !== request.mime) {
      throw new EncodeError('COL-4003', `requested ${request.mime}, got ${blob.type}`)
    }

    sequence += 1
    const name = ensureUniqueName(
      options.pattern
        ? formatFileName(options.pattern, {
            job: options.jobId ?? 'job',
            index: sequence,
            total: options.total ?? sequence,
            width: request.width,
            height: request.height,
            preset: options.presetId,
            layout: options.layoutId,
            date: new Date(),
            extension: extensionFor(request.mime),
          })
        : buildFileName({
            prefix: options.prefix,
            presetId: options.presetId,
            layoutId: options.layoutId,
            sequence,
            width: request.width,
            height: request.height,
            mime: request.mime,
          }),
      used,
    )

    const bytes = await readBlobBytes(blob)
    if (bytes.byteLength === 0) {
      throw new EncodeError('COL-4003', 'encoder produced an empty file')
    }

    return {
      name,
      mime: request.mime,
      bytes,
      width: request.width,
      height: request.height,
    }
  }
}

/**
 * Reads a Blob's bytes across environments. jsdom's Blob has no `arrayBuffer()`,
 * and some older engines lack `Response`; FileReader is the last resort.
 */
export async function readBlobBytes(blob: Blob): Promise<Uint8Array> {
  const maybeArrayBuffer = (blob as unknown as { arrayBuffer?: () => Promise<ArrayBuffer> }).arrayBuffer
  if (typeof maybeArrayBuffer === 'function') {
    return new Uint8Array(await maybeArrayBuffer.call(blob))
  }

  // FileReader before Response: undici's Response stringifies foreign Blob
  // implementations (e.g. jsdom's) into "[object Blob]" instead of reading bytes.
  if (typeof FileReader === 'function') {
    try {
      return await new Promise<Uint8Array>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer))
        reader.onerror = () => reject(new EncodeError('COL-4003', 'cannot read encoded bytes'))
        reader.readAsArrayBuffer(blob)
      })
    } catch {
      // fall through to Response
    }
  }

  if (typeof Response === 'function') {
    try {
      return new Uint8Array(await new Response(blob as unknown as BodyInit).arrayBuffer())
    } catch {
      // fall through to the final error
    }
  }

  throw new EncodeError('COL-4003', 'cannot read encoded bytes')
}
