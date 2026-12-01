/**
 * Job scheduler (§4.3 / F-09 / F-11).
 *
 * Rules encoded here:
 * - global concurrency cap (default 3, dynamically reducible to 1);
 * - FIFO within a group, round-robin across groups, "pin next" for an explicit
 *   user action;
 * - one running job per group, so a batch cannot starve its own images;
 * - resident-pixel budget: a job that would exceed it waits, *unless* nothing is
 *   running — then it starts in `downgraded` mode instead of deadlocking.
 *
 * The scheduler owns no timers and performs no rendering: it only decides what
 * may run next, which makes it fully testable.
 */

export interface JobResourceCost {
  /** Pixels that will be decoded at once. */
  decodePixels: number
  /** Pixels of the output canvas. */
  canvasPixels?: number
  /** Number of files this job will write. */
  outputFiles?: number
}

export interface SchedulerJobInput {
  id: string
  /** Jobs in the same group never run concurrently. */
  groupId?: string
  cost: JobResourceCost
}

interface QueuedJob {
  id: string
  groupId: string
  cost: Required<JobResourceCost>
  createdAt: number
  sequence: number
  pinned: boolean
  cancelling: boolean
}

export interface StartedJob {
  id: string
  groupId: string
  /** True when the budget forced this job to start anyway (nothing else running). */
  downgraded: boolean
}

export interface SchedulerOptions {
  /** 1..3. Values outside the range are clamped. */
  concurrency?: number
  /** Resident decode-pixel budget; defaults to the product ceiling. */
  residentPixelBudget?: number
  now?: () => number
}

export const MIN_CONCURRENCY = 1
export const MAX_CONCURRENCY = 3
export const DEFAULT_RESIDENT_PIXELS = 16_777_216

export type CancelOutcome = 'removed' | 'cancelling' | 'not-found'

export class Scheduler {
  private readonly queue: QueuedJob[] = []
  private readonly running = new Map<string, QueuedJob>()
  private readonly now: () => number
  private concurrency: number
  private budget: number
  private sequence = 0

  constructor(options: SchedulerOptions = {}) {
    this.now = options.now ?? Date.now
    this.concurrency = clampConcurrency(options.concurrency ?? MAX_CONCURRENCY)
    this.budget = Math.max(1, options.residentPixelBudget ?? DEFAULT_RESIDENT_PIXELS)
  }

  get concurrencyLimit(): number {
    return this.concurrency
  }

  get residentPixelBudget(): number {
    return this.budget
  }

  get runningCount(): number {
    return this.running.size
  }

  get queuedCount(): number {
    return this.queue.length
  }

  setConcurrency(value: number): void {
    this.concurrency = clampConcurrency(value)
  }

  /**
   * Lowers the budget (device pressure, page hidden).
   * Running jobs are never interrupted; only new starts are blocked.
   */
  setResidentPixelBudget(value: number): void {
    this.budget = Math.max(1, Math.floor(value))
  }

  submit(input: SchedulerJobInput): void {
    if (this.running.has(input.id) || this.queue.some((job) => job.id === input.id)) {
      throw new Error(`duplicate job id: ${input.id}`)
    }
    this.queue.push({
      id: input.id,
      groupId: input.groupId ?? input.id,
      cost: {
        decodePixels: Math.max(0, Math.floor(input.cost.decodePixels)),
        canvasPixels: Math.max(0, Math.floor(input.cost.canvasPixels ?? 0)),
        outputFiles: Math.max(0, Math.floor(input.cost.outputFiles ?? 1)),
      },
      createdAt: this.now(),
      sequence: this.sequence++,
      pinned: false,
      cancelling: false,
    })
  }

  /** Moves a queued job to the front (explicit user action only). */
  pinNext(id: string): boolean {
    const job = this.queue.find((entry) => entry.id === id)
    if (!job) return false
    job.pinned = true
    return true
  }

  /**
   * Starts the next eligible job, or returns undefined when nothing can start.
   * Callers must invoke `finish()` when the job leaves the running state.
   */
  startNext(): StartedJob | undefined {
    if (this.running.size >= this.concurrency) return undefined
    if (this.queue.length === 0) return undefined

    const ordered = [...this.queue].sort(compareJobs)
    const runningGroups = new Set([...this.running.values()].map((job) => job.groupId))
    const usedPixels = [...this.running.values()].reduce((sum, job) => sum + job.cost.decodePixels, 0)

    let fallback: QueuedJob | undefined

    for (const job of ordered) {
      if (runningGroups.has(job.groupId)) continue
      if (!fallback) fallback = job
      if (usedPixels + job.cost.decodePixels > this.budget) continue

      this.markRunning(job)
      return { id: job.id, groupId: job.groupId, downgraded: false }
    }

    // Deadlock guard: nothing is running, so waiting for budget would freeze the
    // queue forever. Start the first group-eligible job and let the caller
    // downgrade its parameters.
    if (this.running.size === 0 && fallback) {
      this.markRunning(fallback)
      return { id: fallback.id, groupId: fallback.groupId, downgraded: true }
    }

    return undefined
  }

  /** Marks a running job as finished (success, failure or cancellation). */
  finish(id: string): boolean {
    return this.running.delete(id)
  }

  cancel(id: string): CancelOutcome {
    const queuedIndex = this.queue.findIndex((job) => job.id === id)
    if (queuedIndex >= 0) {
      this.queue.splice(queuedIndex, 1)
      return 'removed'
    }
    const running = this.running.get(id)
    if (running) {
      // The scheduler cannot kill a Worker; it flags the job so the owner stops
      // at the next atomic step and then calls finish().
      running.cancelling = true
      return 'cancelling'
    }
    return 'not-found'
  }

  isCancelling(id: string): boolean {
    return this.running.get(id)?.cancelling ?? false
  }

  /** 1-based position in the queue, or 0 when not queued. */
  queuePosition(id: string): number {
    const ordered = [...this.queue].sort(compareJobs)
    const index = ordered.findIndex((job) => job.id === id)
    return index === -1 ? 0 : index + 1
  }

  /** Snapshot for the task panel. */
  snapshot(): {
    concurrency: number
    budget: number
    running: Array<{ id: string; groupId: string; cancelling: boolean }>
    queued: Array<{ id: string; groupId: string; position: number }>
  } {
    const ordered = [...this.queue].sort(compareJobs)
    return {
      concurrency: this.concurrency,
      budget: this.budget,
      running: [...this.running.values()].map((job) => ({
        id: job.id,
        groupId: job.groupId,
        cancelling: job.cancelling,
      })),
      queued: ordered.map((job, index) => ({ id: job.id, groupId: job.groupId, position: index + 1 })),
    }
  }

  private markRunning(job: QueuedJob): void {
    const index = this.queue.indexOf(job)
    if (index >= 0) this.queue.splice(index, 1)
    job.pinned = false
    this.running.set(job.id, job)
  }
}

function clampConcurrency(value: number): number {
  if (!Number.isFinite(value)) return MAX_CONCURRENCY
  return Math.min(MAX_CONCURRENCY, Math.max(MIN_CONCURRENCY, Math.floor(value)))
}

function compareJobs(a: QueuedJob, b: QueuedJob): number {
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
  if (a.sequence !== b.sequence) return a.sequence - b.sequence
  return a.createdAt - b.createdAt
}
