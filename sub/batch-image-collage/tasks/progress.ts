/**
 * Progress, ETA and heartbeat (§4.3 / F-10 / F-12).
 *
 * A long task must never look frozen: the UI needs a stage, a current/total
 * counter, an honest ETA (or explicitly "calculating"), and a heartbeat that
 * flips to a warning after ten seconds of silence.
 */

import type { TaskState } from './task-state-machine'

export const HEARTBEAT_INTERVAL_MS = 3000
export const HEARTBEAT_STALL_MS = 10_000

export type Eta = { kind: 'unknown' } | { kind: 'estimate'; remainingMs: number }

export interface ProgressInput {
  stage: TaskState
  /** Index of the item being processed, 0-based. */
  current?: number
  /** Total items in this stage. */
  total?: number
  startedAt: number
  now: number
  /** 1-based queue position, 0/undefined when running. */
  queuePosition?: number
}

export interface ProgressSnapshot {
  stage: TaskState
  current: number
  total: number
  /** 0..100, or null when the stage cannot report a ratio. */
  percent: number | null
  elapsedMs: number
  eta: Eta
  queuePosition: number
  /** One-line, redaction-safe summary for logs. */
  summary: string
}

export function computeProgress(input: ProgressInput): ProgressSnapshot {
  const current = Math.max(0, Math.floor(input.current ?? 0))
  const total = Math.max(0, Math.floor(input.total ?? 0))
  const elapsedMs = Math.max(0, input.now - input.startedAt)
  const percent = total > 0 ? Math.min(100, Math.round((current / total) * 100)) : null

  return {
    stage: input.stage,
    current,
    total,
    percent,
    elapsedMs,
    eta: estimateEta(percent, elapsedMs, current),
    queuePosition: Math.max(0, Math.floor(input.queuePosition ?? 0)),
    summary: summarise(input.stage, current, total, percent, elapsedMs),
  }
}

/**
 * ETA is deliberately conservative: with less than one percent done, or less
 * than a second elapsed, any extrapolation is noise, so we say "unknown" and the
 * UI shows "calculating".
 */
export function estimateEta(percent: number | null, elapsedMs: number, current: number): Eta {
  if (percent === null || percent <= 0 || current <= 0) return { kind: 'unknown' }
  if (percent >= 100) return { kind: 'estimate', remainingMs: 0 }
  if (elapsedMs < 1000) return { kind: 'unknown' }

  const remaining = (elapsedMs * (100 - percent)) / percent
  if (!Number.isFinite(remaining) || remaining < 0) return { kind: 'unknown' }
  return { kind: 'estimate', remainingMs: Math.round(remaining) }
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '0s'
  const seconds = Math.round(ms / 1000)
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return rest === 0 ? `${minutes}m` : `${minutes}m ${rest}s`
}

function summarise(
  stage: TaskState,
  current: number,
  total: number,
  percent: number | null,
  elapsedMs: number,
): string {
  const parts = [`[${stage}]`]
  if (total > 0) parts.push(`${current}/${total}`)
  if (percent !== null) parts.push(`${percent}%`)
  parts.push(`elapsed ${formatDuration(elapsedMs)}`)
  return parts.join(' ')
}

export type HeartbeatStatus = 'ok' | 'waiting' | 'stalled'

export interface HeartbeatOptions {
  intervalMs?: number
  stallMs?: number
  now?: () => number
}

/**
 * Tracks liveness of a running task. "waiting" means the task has not emitted a
 * beat yet; "stalled" means the browser has been silent past the threshold and
 * the UI must show the diagnostic panel instead of an endless spinner.
 */
export class HeartbeatMonitor {
  private readonly intervalMs: number
  private readonly stallMs: number
  private readonly now: () => number
  private last: number | null = null
  private beats = 0

  constructor(options: HeartbeatOptions = {}) {
    this.intervalMs = Math.max(250, options.intervalMs ?? HEARTBEAT_INTERVAL_MS)
    this.stallMs = Math.max(this.intervalMs, options.stallMs ?? HEARTBEAT_STALL_MS)
    this.now = options.now ?? Date.now
  }

  beat(): void {
    this.last = this.now()
    this.beats += 1
  }

  get lastBeatAt(): number | null {
    return this.last
  }

  get beatCount(): number {
    return this.beats
  }

  get interval(): number {
    return this.intervalMs
  }

  get stallThreshold(): number {
    return this.stallMs
  }

  silentFor(): number {
    if (this.last === null) return Number.POSITIVE_INFINITY
    return Math.max(0, this.now() - this.last)
  }

  status(): HeartbeatStatus {
    if (this.last === null) return 'waiting'
    return this.silentFor() >= this.stallMs ? 'stalled' : 'ok'
  }

  /** True when the caller should emit the next beat now. */
  isDue(): boolean {
    if (this.last === null) return true
    return this.silentFor() >= this.intervalMs
  }
}
