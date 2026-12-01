/**
 * Job protocol (B-07).
 *
 * Today the executor runs on the main thread. Fixing the message contract now
 * means moving it into a Worker later is a transport change, not a rewrite: the
 * UI, the automation surface and the tests all speak these messages already.
 *
 * Rules:
 * - every message carries `jobId` and `at` (ms since epoch);
 * - `progress` is monotonic within a stage and never goes backwards;
 * - `done` and `error` are terminal: nothing follows them for that job;
 * - `heartbeat` is emitted at least every 10 seconds so a stalled run is visible.
 */

import type { EncodedFile } from './executor'
import type { ErrorCode } from '../data/error-codes'

export const PROTOCOL_VERSION = 1

export type JobStage =
  | 'queued'
  | 'validating'
  | 'preparing'
  | 'rendering'
  | 'encoding'
  | 'writing'
  | 'succeeded'
  | 'failed'
  | 'cancelled'

export interface JobSubmitMessage {
  type: 'submit'
  version: number
  jobId: string
  at: number
  /** Pixel budget the sender may use; the worker must never exceed it. */
  residentPixelBudget: number
  count: number
}

export interface JobProgressMessage {
  type: 'progress'
  version: number
  jobId: string
  at: number
  stage: JobStage
  current: number
  total: number
}

export interface JobHeartbeatMessage {
  type: 'heartbeat'
  version: number
  jobId: string
  at: number
}

export interface JobCancelMessage {
  type: 'cancel'
  version: number
  jobId: string
  at: number
  reason: string
}

export interface JobDoneMessage {
  type: 'done'
  version: number
  jobId: string
  at: number
  files: Array<Omit<EncodedFile, 'bytes'> & { bytes: number }>
}

export interface JobErrorMessage {
  type: 'error'
  version: number
  jobId: string
  at: number
  code: ErrorCode
  message: string
}

export type JobMessage =
  | JobSubmitMessage
  | JobProgressMessage
  | JobHeartbeatMessage
  | JobCancelMessage
  | JobDoneMessage
  | JobErrorMessage

export const HEARTBEAT_INTERVAL_MS = 5_000
export const STALL_THRESHOLD_MS = HEARTBEAT_INTERVAL_MS * 2

/**
 * Terminal-state guard: a job that has finished must not accept further messages
 * other than a late cancel acknowledgement.
 */
export function isTerminal(message: JobMessage): boolean {
  return message.type === 'done' || message.type === 'error'
}

export interface ProtocolViolation {
  reason: 'job-id-mismatch' | 'after-terminal' | 'progress-backwards' | 'wrong-version'
  detail: string
}

/**
 * Validates a stream of messages for one job. Returns violations in order; an
 * empty array means the stream is well-formed.
 */
export function validateStream(messages: JobMessage[], expectedJobId?: string): ProtocolViolation[] {
  const violations: ProtocolViolation[] = []
  let terminal = false
  let lastStage = ''
  let lastCurrent = 0

  for (const message of messages) {
    if (message.version !== PROTOCOL_VERSION) {
      violations.push({ reason: 'wrong-version', detail: `${message.type} v${message.version}` })
    }
    if (expectedJobId && message.jobId !== expectedJobId) {
      violations.push({ reason: 'job-id-mismatch', detail: `${message.jobId} != ${expectedJobId}` })
    }
    if (terminal) {
      violations.push({ reason: 'after-terminal', detail: message.type })
      continue
    }
    if (message.type === 'progress') {
      const sameStage = message.stage === lastStage
      if (sameStage && message.current < lastCurrent) {
        violations.push({
          reason: 'progress-backwards',
          detail: `${message.stage}: ${message.current} < ${lastCurrent}`,
        })
      }
      if (!sameStage) {
        lastStage = message.stage
        lastCurrent = 0
      }
      lastCurrent = Math.max(lastCurrent, message.current)
    }
    if (isTerminal(message)) terminal = true
  }

  return violations
}

/** Serialises a done message without shipping the file bytes themselves. */
export function doneMessage(jobId: string, files: EncodedFile[], at = Date.now()): JobDoneMessage {
  return {
    type: 'done',
    version: PROTOCOL_VERSION,
    jobId,
    at,
    files: files.map((file) => ({
      name: file.name,
      mime: file.mime,
      width: file.width,
      height: file.height,
      bytes: file.bytes.byteLength,
    })),
  }
}
