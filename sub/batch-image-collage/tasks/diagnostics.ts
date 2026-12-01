/**
 * Structured diagnostics (§4.3 / K-18 / K-21).
 *
 * Two hard rules:
 * 1. logs never contain file names, absolute paths, SVG source or directory
 *    handles — everything passes through `redact()` first;
 * 2. every breakpoint carries a stable error code, so a screenshot of the panel
 *    is actionable on its own.
 */

import { categoryOf, getError, isErrorCode, type ErrorCategory, type ErrorCode } from '../data/error-codes'
import type { ProgressSnapshot } from './progress'

export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export interface LogEntry {
  at: number
  level: LogLevel
  stage: string
  message: string
  code?: ErrorCode
  category?: ErrorCategory
  /** Redacted, JSON-safe extras (counts, sizes, ids). */
  data?: Record<string, unknown>
}

const PATH_PATTERN = /(?:[A-Za-z]:\\|\/)[^\s"'<>()[\]]+/g
// Single token only. Allowing spaces made the pattern swallow whole sentences
// ("produced collage.png" matched as one file name). Input names never reach the
// logs anyway; this is a defence-in-depth net for messages we do not control.
const FILE_PATTERN = /\b[\w][\w.\-]{0,120}\.(?:png|jpe?g|webp|gif|apng|svg|avif|bmp|heic|heif|tiff?|psd)\b/gi
// Data URLs can be enormous and may embed user content.
const DATA_URL_PATTERN = /data:[^\s"')]{16,}/gi

/** Replaces anything that could identify a file or a machine. */
export function redact(text: string): string {
  return text
    .replace(DATA_URL_PATTERN, '[data-url]')
    .replace(PATH_PATTERN, '[path]')
    .replace(FILE_PATTERN, '[file]')
}

export function redactValue(value: unknown): unknown {
  if (typeof value === 'string') return redact(value)
  if (Array.isArray(value)) return value.map(redactValue)
  if (value && typeof value === 'object') {
    const output: Record<string, unknown> = {}
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      output[redact(key)] = redactValue(entry)
    }
    return output
  }
  return value
}

export interface CreateLogInput {
  level?: LogLevel
  stage: string
  message: string
  code?: ErrorCode
  data?: Record<string, unknown>
  now?: number
}

export function createLogEntry(input: CreateLogInput): LogEntry {
  const now = input.now ?? Date.now()
  const entry: LogEntry = {
    at: now,
    level: input.level ?? 'info',
    stage: input.stage,
    message: redact(input.message),
  }
  if (input.code) {
    entry.code = input.code
    if (isErrorCode(input.code)) entry.category = categoryOf(input.code)
  }
  if (input.data) {
    entry.data = redactValue(input.data) as Record<string, unknown>
  }
  return entry
}

/** Fixed-size ring buffer so a long batch cannot grow memory without bound. */
export class LogBuffer {
  private readonly entries: LogEntry[] = []

  constructor(private readonly capacity = 200) {
    if (capacity <= 0) throw new Error('LogBuffer capacity must be positive')
  }

  push(entry: LogEntry): void {
    this.entries.push(entry)
    if (this.entries.length > this.capacity) this.entries.splice(0, this.entries.length - this.capacity)
  }

  get size(): number {
    return this.entries.length
  }

  /** Most recent `count` entries, oldest first. */
  tail(count = 20): LogEntry[] {
    return this.entries.slice(Math.max(0, this.entries.length - count))
  }

  all(): readonly LogEntry[] {
    return this.entries
  }
}

export interface DiagnosticReportInput {
  taskId: string
  code: ErrorCode
  stage: string
  progress?: ProgressSnapshot
  logs: LogEntry[]
  browser?: string
  now?: number
  /** Extra context, redacted before use. */
  extra?: Record<string, unknown>
}

export interface DiagnosticReport {
  taskId: string
  code: ErrorCode
  category: ErrorCategory
  stage: string
  createdAt: number
  browser?: string
  progress?: { stage: string; percent: number | null; elapsedMs: number; etaMs: number | null }
  recentLogs: Array<{ at: number; level: LogLevel; stage: string; message: string; code?: ErrorCode }>
  /** Human readable block for the copy button. */
  text: string
}

export function buildDiagnosticReport(input: DiagnosticReportInput): DiagnosticReport {
  const definition = getError(input.code)
  const createdAt = input.now ?? Date.now()
  const recent = input.logs.slice(-20).map((entry) => ({
    at: entry.at,
    level: entry.level,
    stage: entry.stage,
    message: entry.message,
    ...(entry.code ? { code: entry.code } : {}),
  }))

  const report: DiagnosticReport = {
    taskId: input.taskId,
    code: input.code,
    category: definition.category,
    stage: input.stage,
    createdAt,
    browser: input.browser,
    progress: input.progress
      ? {
          stage: input.progress.stage,
          percent: input.progress.percent,
          elapsedMs: input.progress.elapsedMs,
          etaMs: input.progress.eta.kind === 'estimate' ? input.progress.eta.remainingMs : null,
        }
      : undefined,
    recentLogs: recent,
    text: '',
  }

  const lines: string[] = [
    `MemeJPG collage diagnostics`,
    `task: ${input.taskId}`,
    `code: ${input.code} (${definition.category})`,
    `description: ${definition.description}`,
    `stage: ${input.stage}`,
    `created: ${new Date(createdAt).toISOString()}`,
  ]
  if (input.browser) lines.push(`browser: ${redact(input.browser)}`)
  if (report.progress) {
    lines.push(
      `progress: ${report.progress.stage} ${report.progress.percent ?? 'unknown'}% ` +
        `elapsed ${report.progress.elapsedMs}ms eta ${report.progress.etaMs ?? 'unknown'}ms`,
    )
  }
  if (input.extra) {
    lines.push(`extra: ${JSON.stringify(redactValue(input.extra))}`)
  }
  lines.push('recent logs:')
  for (const entry of recent) {
    lines.push(`  ${new Date(entry.at).toISOString()} ${entry.level} [${entry.stage}] ${entry.message}`)
  }

  report.text = redact(lines.join('\n'))
  return report
}
