/**
 * Job executor (§4.3 / F-04 / F-05 / F-08).
 *
 * Owns one collage generation end to end:
 *   validating → preparing → rendering → encoding → writing
 * and never touches the DOM itself. Decoding, painting, encoding and writing are
 * injected, which keeps the pipeline testable and lets the browser layer decide
 * canvas vs OffscreenCanvas.
 *
 * Cancellation is cooperative: `JobController.cancel()` flips a flag, the
 * executor checks it between stages and between images, then transitions to
 * `cancelled` and stops. No promise is left dangling and no partial file is
 * written.
 */

import { categoryOf, isErrorCode, type ErrorCode } from '../data/error-codes'
import { MAX_PIXELS, checkBatchCount, checkSize, tierProfile, type DeviceTier } from '../core/limits'
import { createYielder } from '../core/scheduling'
import { sampleMemorySync, formatBytes } from '../core/memory'
import { normalizeConfig, validateConfig } from '../core/config-schema'
import { getLayout } from '../core/layouts'
import { RandomSource } from '../core/random'
import { planInputs, type InputCandidate, type PlanResult } from '../core/input-plan'
import { applySlotOverrides } from '../core/slot-overrides'
import { resolveSpacing } from '../core/spacing'
import { PROTOCOL_VERSION, doneMessage, type JobMessage, type JobStage as JobProgressStage } from './protocol'
import { flattenColor, needsFlatten } from '../core/encode-plan'
import type { RenderImage } from '../core/render/collage'
import type { CollageConfig } from '../types/config'
import type { Slot } from '../types/layout'
import { LogBuffer, createLogEntry, type LogEntry } from './diagnostics'
import { computeProgress, type ProgressSnapshot } from './progress'
import { TaskStateMachine, type TransitionRecord } from './task-state-machine'

export interface DecodeRequest {
  candidateId: string
  targetWidth: number
  targetHeight: number
}

/** Closes decoded bitmaps (F-05); canvases need no cleanup. */
export function releaseImages(images: RenderImage[]): void {
  for (const image of images) {
    const bitmap = image.bitmap as { close?: () => void }
    bitmap.close?.()
  }
  images.length = 0
}

export interface EncodeRequest {
  mime: string
  quality?: number
  width: number
  height: number
  /**
   * Set when the render must be composited onto an opaque colour first (JPEG has
   * no alpha). Encoding adapters apply it before touching the encoder.
   */
  flattenColor?: string
}

export interface EncodedFile {
  name: string
  mime: string
  bytes: Uint8Array
  width: number
  height: number
}

export interface RenderRequest {
  width: number
  height: number
  slots: Slot[]
  images: RenderImage[]
  config: CollageConfig
  seed: number
}

export interface JobDependencies {
  /** Decodes and normalises one input (EXIF applied, SVG rasterised). */
  decode(request: DecodeRequest): Promise<RenderImage>
  /** Paints the collage and returns an opaque handle (canvas or bitmap). */
  render(request: RenderRequest): Promise<unknown>
  /** Encodes the painted result. */
  encode(handle: unknown, request: EncodeRequest): Promise<EncodedFile>
  /** Delivers the file (download, directory handle or ZIP entry). */
  write(file: EncodedFile): Promise<void>
  now?: () => number
  onProgress?: (snapshot: ProgressSnapshot) => void
  onLog?: (entry: LogEntry) => void
  /**
   * Protocol transport (B-07). Main-thread callers can ignore it; a Worker
   * transport forwards these messages unchanged.
   */
  onMessage?: (message: JobMessage) => void
}

export interface JobInput {
  jobId: string
  config: CollageConfig
  candidates: InputCandidate[]
  output: { mime: string; quality?: number }
  /** Device tier drives the resident-pixel budget; defaults to medium. */
  tier?: DeviceTier
  /** Pins specific slots to specific candidates (product: replace one slot). */
  slotOverrides?: Record<number, string>
  allowDuplicate?: boolean
  /** Clock injection for deterministic tests. */
  now?: () => number
}

export type JobStatus = 'succeeded' | 'failed' | 'cancelled'

export interface JobResult {
  jobId: string
  status: JobStatus
  files: EncodedFile[]
  error?: { code: ErrorCode; category: string; message: string }
  plan?: PlanResult
  progress: ProgressSnapshot
  logs: LogEntry[]
  history: TransitionRecord[]
}

/** Shared cancel flag; the UI holds it, the executor polls it. */
export class JobController {
  private _cancelled = false
  private _paused = false
  private _reason = 'user'

  cancel(reason = 'user'): void {
    this._cancelled = true
    this._paused = false
    this._reason = reason
  }

  /**
   * F-17: pausing only takes effect at an atomic boundary (between images or
   * before encoding). In-flight decode/encode calls are never interrupted.
   */
  pause(): void {
    if (!this._cancelled) this._paused = true
  }

  resume(): void {
    this._paused = false
  }

  get paused(): boolean {
    return this._paused
  }

  get cancelled(): boolean {
    return this._cancelled
  }

  get reason(): string {
    return this._reason
  }
}

class JobCancelledError extends Error {
  constructor() {
    super('job cancelled')
    this.name = 'JobCancelledError'
  }
}

/** Maps a thrown error onto a stable code so the UI always has something to show. */
export function classifyError(error: unknown): { code: ErrorCode; message: string } {
  const message = error instanceof Error ? error.message : String(error)

  // Adapters (decode/encode/write) attach a stable code; honour it first so the
  // UI keeps the precise reason instead of a generic COL-9001.
  if (typeof error === 'object' && error && 'code' in error) {
    const explicit = String((error as { code: unknown }).code)
    if (isErrorCode(explicit)) return { code: explicit, message }
  }

  const name = typeof error === 'object' && error && 'name' in error ? String((error as { name: unknown }).name) : ''

  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return { code: 'COL-3001', message }
    case 'NotFoundError':
      return { code: 'COL-3002', message }
    case 'QuotaExceededError':
    case 'InvalidStateError':
      return { code: 'COL-2003', message }
    case 'EncodingError':
      return { code: 'COL-4003', message }
    case 'AbortError':
      return { code: 'COL-2005', message }
    default:
      return { code: 'COL-9001', message }
  }
}

export async function executeJob(
  input: JobInput,
  deps: JobDependencies,
  controller: JobController = new JobController(),
): Promise<JobResult> {
  const now = input.now ?? deps.now ?? Date.now
  const machine = new TaskStateMachine({ now })
  const logs = new LogBuffer(200)
  const startedAt = now()
  let lastProgress: ProgressSnapshot = computeProgress({ stage: 'queued', startedAt, now: now() })

  const log = (stage: string, message: string, code?: ErrorCode, data?: Record<string, unknown>) => {
    const entry = createLogEntry({ stage, message, code, data, now: now() })
    logs.push(entry)
    deps.onLog?.(entry)
  }

  const report = (stage: ProgressSnapshot['stage'], current?: number, total?: number) => {
    lastProgress = computeProgress({ stage, current, total, startedAt, now: now() })
    deps.onProgress?.(lastProgress)
    emit({
      type: 'progress',
      version: PROTOCOL_VERSION,
      jobId: input.jobId,
      at: now(),
      stage: stage as JobProgressStage,
      current: lastProgress.current ?? 0,
      total: lastProgress.total ?? 0,
    })
    emit({ type: 'heartbeat', version: PROTOCOL_VERSION, jobId: input.jobId, at: now() })
  }

  const ensureLive = () => {
    if (controller.cancelled) throw new JobCancelledError()
  }

  const emitTerminal = (status: JobStatus, files: EncodedFile[], extra: Partial<JobResult>) => {
    if (status === 'succeeded') {
      emit(doneMessage(input.jobId, files, now()))
      return
    }
    emit({
      type: 'error',
      version: PROTOCOL_VERSION,
      jobId: input.jobId,
      at: now(),
      code: extra.error?.code ?? 'COL-9001',
      message: extra.error?.message ?? status,
    })
  }

  const finish = (status: JobStatus, files: EncodedFile[] = [], extra: Partial<JobResult> = {}): JobResult => {
    emitTerminal(status, files, extra)
    return {
    jobId: input.jobId,
    status,
    files,
    progress: lastProgress,
    logs: logs.all() as LogEntry[],
    history: machine.history as TransitionRecord[],
    ...extra,
    }
  }

  const bail = (code: ErrorCode, message: string, extra: Partial<JobResult> = {}): JobResult => {
    log('validating', message, code)
    machine.fail(message)
    return finish('failed', [], { error: { code, category: categoryOf(code), message }, ...extra })
  }

  const emit = (message: JobMessage) => deps.onMessage?.(message)

  try {
    emit({
      type: 'submit',
      version: PROTOCOL_VERSION,
      jobId: input.jobId,
      at: now(),
      residentPixelBudget: MAX_PIXELS,
      count: input.config.count,
    })

    // ---------------------------------------------------------- validating
    machine.transition('queued')
    report('queued')
    machine.transition('validating')
    report('validating')

    const normalized = normalizeConfig(input.config)
    const validation = validateConfig(normalized.config)
    if (!validation.ok) {
      const code: ErrorCode = validation.problems.some((problem) => problem.includes('4096'))
        ? 'COL-2002'
        : 'COL-9001'
      return bail(code, validation.problems.join('; '))
    }
    const config = normalized.config

    const batchCheck = checkBatchCount(config.count)
    if (!batchCheck.ok) {
      return bail('COL-9001', batchCheck.violations[0]?.message ?? 'invalid batch count')
    }

    const layout = getLayout(config.layoutId)
    if (!layout) return bail('COL-5001', `unknown layout: ${config.layoutId}`)

    const size = checkSize(config.output)
    if (!size.ok) return bail('COL-2002', size.violations[0]?.message ?? 'invalid output size')

    ensureLive()

    // ----------------------------------------------------------- preparing
    machine.transition('preparing')
    report('preparing')

    const spacing = resolveSpacing(config.style, config.output, config.safeArea)
    const slots = layout.compute({
      width: config.output.width,
      height: config.output.height,
      count: Math.max(1, Math.min(input.candidates.length, layout.maxCount)),
      params: config.layoutParams,
      random: new RandomSource(config.seed),
      gap: spacing.gap,
      padding: spacing.padding,
      safeArea: spacing.safeArea,
    })

    if (slots.length === 0) return bail('COL-5001', 'layout produced no slots')

    const profile = tierProfile(input.tier ?? 'medium')
    const overrides = input.slotOverrides
    const availableIds = new Set(input.candidates.map((candidate) => candidate.id))
    const planned = planInputs(input.candidates, slots, {
      allowDuplicate: input.allowDuplicate ?? false,
      residentPixelBudget: Math.min(profile.residentInputPixels, 16_777_216),
      fit: config.fit,
    })

    // Overrides are applied after planning so the budget/dedup decisions stay the
    // planner's, and only the pinned slot changes.
    const plan = {
      ...planned,
      entries: applySlotOverrides(planned.entries, overrides, availableIds),
    }

    if (plan.status === 'insufficient') {
      const detail = plan.warnings.find((warning) => warning.code === 'insufficient-assets')?.detail ?? ''
      return bail('COL-5004', `insufficient assets: ${detail}`, { plan })
    }
    if (plan.warnings.some((warning) => warning.code === 'downgraded-for-budget')) {
      log('preparing', 'decode budget downgraded', 'COL-2001', { entries: plan.entries.length })
    }

    ensureLive()

    // ----------------------------------------------------------- rendering
    machine.transition('rendering')
    const images: RenderImage[] = []
    const total = plan.entries.length
    const yielder = createYielder()
    let reportedPause = false

    for (const [index, entry] of plan.entries.entries()) {
      // F-17: the boundary between two images is the only place pause is honoured.
      while (controller.paused) {
        if (!reportedPause) {
          log('preparing', 'paused at an image boundary')
          reportedPause = true
        }
        ensureLive()
        await new Promise((resolve) => setTimeout(resolve, 50))
      }
      if (reportedPause) {
        log('preparing', 'resumed')
        reportedPause = false
      }

      ensureLive()
      report('rendering', index, total)
      images.push(
        await deps.decode({
          candidateId: entry.candidateId,
          targetWidth: entry.targetWidth,
          targetHeight: entry.targetHeight,
        }),
      )
      report('rendering', index + 1, total)
      // F-15: hand control back to the browser so the page keeps painting.
      await yielder.maybeYield()
    }
    log('rendering', `decoded ${total} images`, undefined, { yields: yielder.yields })
    ensureLive()

    let rendered: unknown
    try {
      rendered = await deps.render({
        width: config.output.width,
        height: config.output.height,
        slots,
        images,
        config,
        seed: config.seed,
      })
    } finally {
      // F-05: a cancelled or failed run must not keep decoded bitmaps alive.
      if (machine.state !== 'rendering') releaseImages(images)
    }
    ensureLive()

    // ------------------------------------------------------------ encoding
    machine.transition('encoding')
    report('encoding', 0, 1)
    const flatten = needsFlatten(input.output.mime, config.background)
      ? flattenColor(config.background)
      : undefined
    if (flatten) {
      log('encoding', 'flattening transparency for an opaque format', 'COL-4001', { color: flatten })
    }

    const file = await deps.encode(rendered, {
      mime: input.output.mime,
      quality: input.output.quality,
      width: config.output.width,
      height: config.output.height,
      ...(flatten ? { flattenColor: flatten } : {}),
    })
    report('encoding', 1, 1)
    // F-16: record an estimate before the bitmaps are released.
    const memory = sampleMemorySync(images.reduce((sum, image) => sum + image.width * image.height, 0))
    log('encoding', `memory ${memory.kind}: ${formatBytes(memory.bytes)}`)
    releaseImages(images)
    ensureLive()

    // ------------------------------------------------------------- writing
    machine.transition('writing')
    report('writing', 0, 1)
    await deps.write(file)
    report('writing', 1, 1)

    machine.transition('succeeded')
    log('succeeded', `produced ${file.name}`, undefined, {
      bytes: file.bytes.byteLength,
      width: file.width,
      height: file.height,
      mime: file.mime,
    })
    return finish('succeeded', [file], { plan })
  } catch (error) {
    if (error instanceof JobCancelledError) {
      machine.cancel(controller.reason)
      log('cancelled', `cancelled: ${controller.reason}`)
      return finish('cancelled', [])
    }

    const classified = classifyError(error)
    machine.fail(classified.message)
    log('failed', classified.message, classified.code)
    return finish('failed', [], {
      error: { code: classified.code, category: categoryOf(classified.code), message: classified.message },
    })
  }
}
