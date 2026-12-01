/**
 * Input planning (C-10 / C-12 / C-13 / C-15 / C-19).
 *
 * Converts "user picked some files" into a concrete decode plan:
 * - drops directory noise (`.DS_Store`, `Thumbs.db`, hidden files);
 * - skips formats we cannot decode (L2/L3) with a precise reason;
 * - de-duplicates identical content (size + hash), which is *not* the same thing
 *   as "allow the same image in several slots";
 * - assigns candidates to slots (unique unless `allowDuplicate`);
 * - picks a decode size per slot and scales the whole plan down when the
 *   resident-pixel budget would be exceeded.
 *
 * Pure by design: no File, no canvas, no DOM. The browser layer feeds it
 * metadata and later performs the actual decode.
 */

import type { FitMode } from '../types/config'
import { isDecodable, type InputFormat, type SupportLevel } from './formats'
import { MAX_FILES, MAX_INPUT_BYTES, MAX_PIXELS } from './limits'

export interface InputCandidate {
  id: string
  name: string
  /** Bytes on disk. */
  size: number
  format: InputFormat
  level: SupportLevel
  width?: number
  height?: number
  /** Content hash; when present, identical files are merged. */
  hash?: string
}

export interface SlotTarget {
  width: number
  height: number
}

export type SkipReason =
  | 'noise'
  | 'unsupported-format'
  | 'duplicate'
  | 'over-file-limit'
  | 'over-byte-limit'

export interface SkippedInput {
  id: string
  reason: SkipReason
  detail?: string
}

export type PlanWarningCode =
  | 'downgraded-for-budget'
  | 'insufficient-assets'
  | 'duplicates-merged'
  | 'files-limit'
  | 'bytes-limit'

export interface PlanWarning {
  code: PlanWarningCode
  detail: string
}

export interface PlannedInput {
  slotIndex: number
  candidateId: string
  /** Size to decode the bitmap at (never larger than the source). */
  targetWidth: number
  targetHeight: number
  /** True when the budget forced a smaller decode size than the slot. */
  downgraded: boolean
}

export interface PlanResult {
  status: 'ok' | 'insufficient'
  entries: PlannedInput[]
  skipped: SkippedInput[]
  warnings: PlanWarning[]
  totalTargetPixels: number
}

export interface PlanOptions {
  allowDuplicate: boolean
  /** Resident decode budget in pixels (tier dependent, see limits.ts). */
  residentPixelBudget?: number
  fit?: FitMode
}

const NOISE_NAMES = new Set(['thumbs.db', 'desktop.ini', '.ds_store'])

/** Directory selection often drags in system files and whole repos. */
export function isNoiseFileName(name: string): boolean {
  const normalised = name.replace(/\\/g, '/')
  const segments = normalised.split('/')
  const base = (segments[segments.length - 1] ?? '').toLowerCase()

  if (base === '' || NOISE_NAMES.has(base)) return true
  if (base.startsWith('.')) return true
  return segments.some((segment) => {
    const lower = segment.toLowerCase()
    return lower === 'node_modules' || lower === '.git' || lower === '__macosx' || lower === 'system volume information'
  })
}

/** Cover/contain fit that never upscales beyond the source pixels. */
export function fitWithin(source: SlotTarget, target: SlotTarget, fit: FitMode = 'cover'): SlotTarget {
  const sourceWidth = Math.max(1, Math.floor(source.width))
  const sourceHeight = Math.max(1, Math.floor(source.height))
  const targetWidth = Math.max(1, Math.floor(target.width))
  const targetHeight = Math.max(1, Math.floor(target.height))

  // Cover decodes the smallest bitmap that still covers the slot on both axes;
  // contain decodes the largest bitmap that fits entirely inside it. Neither may
  // upscale past the source, which is what keeps memory predictable.
  const ratio =
    fit === 'cover'
      ? Math.max(targetWidth / sourceWidth, targetHeight / sourceHeight)
      : Math.min(targetWidth / sourceWidth, targetHeight / sourceHeight)
  const scale = Math.min(1, ratio)
  return {
    width: Math.max(1, Math.round(sourceWidth * scale)),
    height: Math.max(1, Math.round(sourceHeight * scale)),
  }
}

function dedupeKey(candidate: InputCandidate): string {
  return candidate.hash ? `h:${candidate.hash}` : `s:${candidate.size}:${candidate.name}`
}

export function planInputs(
  candidates: InputCandidate[],
  slots: SlotTarget[],
  options: PlanOptions,
): PlanResult {
  const fit: FitMode = options.fit ?? 'cover'
  const budget = Math.max(1, Math.min(options.residentPixelBudget ?? MAX_PIXELS, MAX_PIXELS))
  const skipped: SkippedInput[] = []
  const warnings: PlanWarning[] = []

  const usable: InputCandidate[] = []
  let acceptedFiles = 0
  let acceptedBytes = 0
  let mergedDuplicates = 0
  const seen = new Set<string>()

  for (const candidate of candidates) {
    if (isNoiseFileName(candidate.name)) {
      skipped.push({ id: candidate.id, reason: 'noise', detail: candidate.name })
      continue
    }
    if (!isDecodable(candidate.format)) {
      skipped.push({ id: candidate.id, reason: 'unsupported-format', detail: candidate.format })
      continue
    }
    if (acceptedFiles >= MAX_FILES) {
      skipped.push({ id: candidate.id, reason: 'over-file-limit', detail: String(MAX_FILES) })
      continue
    }
    if (acceptedBytes + candidate.size > MAX_INPUT_BYTES) {
      skipped.push({ id: candidate.id, reason: 'over-byte-limit', detail: String(MAX_INPUT_BYTES) })
      continue
    }

    const key = dedupeKey(candidate)
    if (seen.has(key)) {
      mergedDuplicates += 1
      skipped.push({ id: candidate.id, reason: 'duplicate', detail: candidate.name })
      continue
    }

    seen.add(key)
    acceptedFiles += 1
    acceptedBytes += candidate.size
    usable.push(candidate)
  }

  if (mergedDuplicates > 0) {
    warnings.push({ code: 'duplicates-merged', detail: String(mergedDuplicates) })
  }
  if (skipped.some((item) => item.reason === 'over-file-limit')) {
    warnings.push({ code: 'files-limit', detail: String(MAX_FILES) })
  }
  if (skipped.some((item) => item.reason === 'over-byte-limit')) {
    warnings.push({ code: 'bytes-limit', detail: String(MAX_INPUT_BYTES) })
  }

  const requiredSlots = slots.length
  if (requiredSlots === 0) {
    return { status: 'ok', entries: [], skipped, warnings, totalTargetPixels: 0 }
  }

  const needsUnique = !options.allowDuplicate
  if (needsUnique && usable.length < requiredSlots) {
    warnings.push({
      code: 'insufficient-assets',
      detail: `${usable.length}/${requiredSlots}`,
    })
    return { status: 'insufficient', entries: [], skipped, warnings, totalTargetPixels: 0 }
  }
  if (usable.length === 0) {
    warnings.push({ code: 'insufficient-assets', detail: '0/' + String(requiredSlots) })
    return { status: 'insufficient', entries: [], skipped, warnings, totalTargetPixels: 0 }
  }

  const assignments: Array<{ slotIndex: number; candidate: InputCandidate; target: SlotTarget }> = []
  for (let slotIndex = 0; slotIndex < requiredSlots; slotIndex += 1) {
    const candidate = usable[slotIndex % usable.length]
    const slot = slots[slotIndex]
    const source: SlotTarget =
      candidate.width && candidate.height
        ? { width: candidate.width, height: candidate.height }
        : { width: slot.width, height: slot.height }
    assignments.push({ slotIndex, candidate, target: fitWithin(source, slot, fit) })
  }

  const totalPixels = assignments.reduce(
    (sum, item) => sum + item.target.width * item.target.height,
    0,
  )

  if (totalPixels <= budget) {
    return {
      status: 'ok',
      entries: assignments.map((item) => ({
        slotIndex: item.slotIndex,
        candidateId: item.candidate.id,
        targetWidth: item.target.width,
        targetHeight: item.target.height,
        downgraded: false,
      })),
      skipped,
      warnings,
      totalTargetPixels: totalPixels,
    }
  }

  // Uniform scale keeps relative sharpness consistent across the collage.
  const factor = Math.sqrt(budget / totalPixels)
  warnings.push({ code: 'downgraded-for-budget', detail: factor.toFixed(3) })

  const entries = assignments.map((item) => {
    const width = Math.max(1, Math.floor(item.target.width * factor))
    const height = Math.max(1, Math.floor(item.target.height * factor))
    return {
      slotIndex: item.slotIndex,
      candidateId: item.candidate.id,
      targetWidth: width,
      targetHeight: height,
      downgraded: width < item.target.width || height < item.target.height,
    }
  })

  return {
    status: 'ok',
    entries,
    skipped,
    warnings,
    totalTargetPixels: entries.reduce((sum, item) => sum + item.targetWidth * item.targetHeight, 0),
  }
}
