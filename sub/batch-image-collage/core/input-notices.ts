/**
 * Input classification beyond "supported / not supported" (C-03).
 *
 * Two stages need to speak about the same file:
 * - before decoding we only know bytes and format (`classifyCandidate`);
 * - after measuring we know pixels (`classifyMeasurement`).
 *
 * Both return the same vocabulary so the UI has one list of notices instead of
 * three ad-hoc ones.
 */

import { MAX_EDGE, MAX_FILES, MAX_INPUT_BYTES, MAX_PIXELS } from './limits'
import type { RejectedFile } from '../browser/inspect'

export type InputNoticeCode =
  | 'noise'
  | 'unsupported'
  | 'unreadable'
  | 'empty'
  | 'over-file-limit'
  | 'over-byte-limit'
  | 'zero-size'
  | 'over-pixels'
  | 'downsampled'

export interface InputNotice {
  name: string
  code: InputNoticeCode
  /** i18n key under `collage.notice.*`. */
  messageKey: string
  /** Extra numbers for the message (size, limit). */
  detail?: Record<string, number>
}

const MESSAGE_KEYS: Record<InputNoticeCode, string> = {
  noise: 'collage.notice.noise',
  unsupported: 'collage.notice.unsupported',
  unreadable: 'collage.notice.unreadable',
  empty: 'collage.notice.empty',
  'over-file-limit': 'collage.notice.overFileLimit',
  'over-byte-limit': 'collage.notice.overByteLimit',
  'zero-size': 'collage.notice.zeroSize',
  'over-pixels': 'collage.notice.overPixels',
  downsampled: 'collage.notice.downsampled',
}

export function notice(code: InputNoticeCode, name: string, detail?: Record<string, number>): InputNotice {
  return { code, name, messageKey: MESSAGE_KEYS[code], ...(detail ? { detail } : {}) }
}

export interface CandidateMeta {
  name: string
  size: number
}

export interface ClassifyOptions {
  /** How many files were already accepted (for the count limit). */
  acceptedCount?: number
  /** Bytes already accepted (for the byte limit). */
  acceptedBytes?: number
}

export interface ClassifyResult {
  ok: boolean
  notice?: InputNotice
}

/**
 * Pre-decode classification. `empty` files never reach the decoder; the two
 * limit codes mark files that were skipped because of collection caps.
 */
export function classifyCandidate(meta: CandidateMeta, options: ClassifyOptions = {}): ClassifyResult {
  if (meta.size === 0) {
    return { ok: false, notice: notice('empty', meta.name, { size: 0 }) }
  }
  if ((options.acceptedCount ?? 0) >= MAX_FILES) {
    return { ok: false, notice: notice('over-file-limit', meta.name, { limit: MAX_FILES }) }
  }
  if ((options.acceptedBytes ?? 0) + meta.size > MAX_INPUT_BYTES) {
    return { ok: false, notice: notice('over-byte-limit', meta.name, { limit: MAX_INPUT_BYTES }) }
  }
  return { ok: true }
}

export interface Measurement {
  width: number
  height: number
}

/**
 * Post-measure classification. A file with a zero edge is unusable; one above the
 * ceiling is accepted but will be downsampled (D-09), so it is a notice rather
 * than a rejection.
 */
export function classifyMeasurement(name: string, size: Measurement): InputNotice | null {
  if (!Number.isFinite(size.width) || !Number.isFinite(size.height) || size.width <= 0 || size.height <= 0) {
    return notice('zero-size', name)
  }

  const pixels = size.width * size.height
  if (pixels > MAX_PIXELS || size.width > MAX_EDGE || size.height > MAX_EDGE) {
    return notice('over-pixels', name, {
      width: size.width,
      height: size.height,
      maxPixels: MAX_PIXELS,
      maxEdge: MAX_EDGE,
    })
  }
  return null
}

const REJECTION_TO_NOTICE: Record<RejectedFile['reason'], InputNoticeCode> = {
  noise: 'noise',
  unsupported: 'unsupported',
  unreadable: 'unreadable',
  empty: 'empty',
  'over-file-limit': 'over-file-limit',
  'over-byte-limit': 'over-byte-limit',
}

/** Converts an inspect rejection into the shared notice vocabulary. */
export function fromRejected(rejected: RejectedFile): InputNotice {
  return notice(REJECTION_TO_NOTICE[rejected.reason] ?? 'noise', rejected.name)
}
