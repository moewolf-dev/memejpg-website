/**
 * Product-level hard limits.
 *
 * Decision log: D-09 / D-23 (see docs/TODO-20261130-BATCH-IMAGE-COLLAGE.md).
 *
 * The ceiling is "a square that can hold a 4K-class image": 4096 x 4096 =
 * 16 777 216 px. Input and output share the same numbers. Because both edges are
 * capped at 4096, the pixel cap is implied for axis-aligned rectangles; it is
 * still checked explicitly so a future edge-cap change cannot silently raise the
 * memory ceiling.
 *
 * These are product parameters, not tuning knobs: UI, the automation API and the
 * test-suite must import them from here. Do not re-declare 4096 elsewhere.
 */

export const MAX_EDGE = 4096
export const MAX_PIXELS = MAX_EDGE * MAX_EDGE // 16_777_216

export const MAX_FILES = 300
export const MAX_INPUT_BYTES = 300 * 1024 * 1024
export const MAX_BATCH_COUNT = 30

export interface Size {
  width: number
  height: number
}

export type LimitReason =
  | 'non-positive'
  | 'non-integer'
  | 'edge-exceeded'
  | 'pixels-exceeded'

export interface LimitViolation {
  reason: LimitReason
  message: string
}

export interface LimitCheck {
  ok: boolean
  pixels: number
  violations: LimitViolation[]
}

export function pixelsOf(size: Size): number {
  const width = Number.isFinite(size.width) ? Math.max(0, Math.trunc(size.width)) : 0
  const height = Number.isFinite(size.height) ? Math.max(0, Math.trunc(size.height)) : 0
  return width * height
}

/** Validates a single requested output (or input) size against the hard limits. */
export function checkSize(size: Size): LimitCheck {
  const violations: LimitViolation[] = []
  const { width, height } = size

  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    violations.push({
      reason: 'non-positive',
      message: 'width and height must be positive finite numbers',
    })
    return { ok: false, pixels: 0, violations }
  }

  if (!Number.isInteger(width) || !Number.isInteger(height)) {
    violations.push({
      reason: 'non-integer',
      message: 'width and height must be integers',
    })
  }

  if (width > MAX_EDGE || height > MAX_EDGE) {
    violations.push({
      reason: 'edge-exceeded',
      message: `long edge must not exceed ${MAX_EDGE}px (got ${Math.max(width, height)})`,
    })
  }

  const pixels = pixelsOf(size)
  if (pixels > MAX_PIXELS) {
    violations.push({
      reason: 'pixels-exceeded',
      message: `total pixels must not exceed ${MAX_PIXELS} (got ${pixels})`,
    })
  }

  return { ok: violations.length === 0, pixels, violations }
}

/**
 * Largest size with the given aspect ratio that still fits the limits.
 * Both edges are clamped to MAX_EDGE, which is where the aspect-preserving
 * calculation actually binds (the pixel cap only binds at the square corner).
 */
export function fitIntoLimit(aspect: Size): Size {
  const width = Math.max(1, Math.trunc(aspect.width))
  const height = Math.max(1, Math.trunc(aspect.height))
  const scale = Math.min(MAX_EDGE / width, MAX_EDGE / height, 1)
  if (scale >= 1) return { width, height }
  return {
    width: Math.max(1, Math.floor(width * scale)),
    height: Math.max(1, Math.floor(height * scale)),
  }
}

export interface BatchCheck {
  ok: boolean
  violations: LimitViolation[]
}

/** Validates the requested generation count for a single batch (D-09). */
export function checkBatchCount(count: number): BatchCheck {
  const violations: LimitViolation[] = []
  if (!Number.isInteger(count) || count <= 0) {
    violations.push({ reason: 'non-positive', message: 'batch count must be a positive integer' })
  } else if (count > MAX_BATCH_COUNT) {
    violations.push({
      reason: 'edge-exceeded',
      message: `batch count must not exceed ${MAX_BATCH_COUNT} (got ${count})`,
    })
  }
  return { ok: violations.length === 0, violations }
}

export interface InputCollectionSize {
  files: number
  bytes: number
}

/** Validates the selected input collection: file count and total bytes. */
export function checkInputCollection(collection: InputCollectionSize): BatchCheck {
  const violations: LimitViolation[] = []
  if (!Number.isInteger(collection.files) || collection.files < 0) {
    violations.push({ reason: 'non-positive', message: 'file count must be a non-negative integer' })
  } else if (collection.files > MAX_FILES) {
    violations.push({
      reason: 'edge-exceeded',
      message: `file count must not exceed ${MAX_FILES} (got ${collection.files})`,
    })
  }
  if (!Number.isFinite(collection.bytes) || collection.bytes < 0) {
    violations.push({ reason: 'non-positive', message: 'total bytes must be a non-negative number' })
  } else if (collection.bytes > MAX_INPUT_BYTES) {
    violations.push({
      reason: 'edge-exceeded',
      message: `total input size must not exceed ${MAX_INPUT_BYTES} bytes`,
    })
  }
  return { ok: violations.length === 0, violations }
}

/* ------------------------------------------------------------------ */
/* Device tiers (§11.4 of the plan)                                    */
/* ------------------------------------------------------------------ */

export type DeviceTier = 'low' | 'medium' | 'high'

export interface DeviceProbe {
  /** navigator.deviceMemory (GiB). Chromium only, Safari/Firefox report undefined. */
  deviceMemory?: number
  /** navigator.hardwareConcurrency. */
  hardwareConcurrency?: number
}

export interface TierProfile {
  concurrency: number
  residentInputPixels: number
  batchCount: number
}

/**
 * Tiers only change concurrency, resident-input pixels and batch size.
 * The OUTPUT ceiling is identical on every device (4096 / 16 777 216):
 * a low-end laptop must still be able to produce a 1080x1080 image.
 */
export const TIER_PROFILES: Record<DeviceTier, TierProfile> = {
  low: { concurrency: 1, residentInputPixels: 8_294_400, batchCount: 10 },
  medium: { concurrency: 2, residentInputPixels: 12_582_912, batchCount: 20 },
  high: { concurrency: 3, residentInputPixels: 16_777_216, batchCount: 30 },
}

/**
 * Conservative tier detection. When the platform does not expose memory or
 * core counts (Safari / Firefox), start at `low` instead of guessing `high`:
 * a slow first task is far cheaper than an OOM kill. The scheduler is expected
 * to upgrade later based on measured task duration.
 */
export function detectDeviceTier(probe: DeviceProbe): DeviceTier {
  const memory = probe.deviceMemory
  const cores = probe.hardwareConcurrency

  if (memory === undefined && cores === undefined) return 'low'

  if (typeof memory === 'number' && memory <= 4) return 'low'
  if (typeof cores === 'number' && cores <= 4) return 'low'

  if (typeof memory === 'number' && memory > 8 && typeof cores === 'number' && cores > 8) {
    return 'high'
  }

  return 'medium'
}

export function tierProfile(tier: DeviceTier): TierProfile {
  return TIER_PROFILES[tier]
}
