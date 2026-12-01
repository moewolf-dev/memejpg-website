/**
 * Recovery policy (C-15 / K-25).
 *
 * Two things belong together: "what should I change?" after a size failure, and
 * "how often may I retry?" after a transient one. Both are pure decisions so the
 * UI can be dumb and the policies can be unit tested.
 */

import type { CollageConfig } from '../types/config'
import { MAX_EDGE } from './limits'
import { getError, isErrorCode } from '../data/error-codes'

/** Size this tool falls back to when the canvas budget is the problem. */
export const DOWNGRADE_TARGET_EDGE = 2048

/** Retries after the first attempt; three total attempts. */
export const MAX_RETRIES = 2

export interface Downgrade {
  /** Config fragment to apply. */
  patch: Pick<CollageConfig, 'output'>
  /** Edge the output is reduced to, for the button label. */
  edge: number
}

/**
 * Suggests a smaller output when the failure is about size or allocation.
 * Returns null for failures where shrinking would not help.
 */
export function suggestDowngrade(config: CollageConfig, code: string): Downgrade | null {
  if (!isErrorCode(code)) return null
  const definition = getError(code)
  if (definition.category !== 'resource') return null

  // Only the size-shaped failures benefit from a smaller canvas.
  if (!['COL-2001', 'COL-2002', 'COL-2003', 'COL-2004'].includes(code)) return null

  const longest = Math.max(config.output.width, config.output.height)
  if (longest <= DOWNGRADE_TARGET_EDGE) return null

  const factor = DOWNGRADE_TARGET_EDGE / longest
  const width = Math.max(1, Math.round(config.output.width * factor))
  const height = Math.max(1, Math.round(config.output.height * factor))

  // Never upscale, never exceed the hard ceiling.
  const edge = Math.min(DOWNGRADE_TARGET_EDGE, MAX_EDGE, longest)
  return { patch: { output: { width, height } }, edge }
}

/** Exponential backoff: 500ms, 1s, then 2s. */
export function retryDelayMs(attempt: number): number {
  const safeAttempt = Math.max(1, Math.floor(attempt))
  return Math.min(8000, 500 * 2 ** (safeAttempt - 1))
}

export interface RetryDecision {
  allowed: boolean
  reason?: 'exhausted' | 'not-retryable'
  delayMs: number
}

/**
 * Decides whether another attempt is allowed.
 * `attempt` is 1-based: 1 means the first retry after the initial run.
 */
export function canRetry(code: string, attempt: number): RetryDecision {
  if (!isErrorCode(code) || !getError(code).retryable) {
    return { allowed: false, reason: 'not-retryable', delayMs: 0 }
  }
  if (attempt > MAX_RETRIES) {
    return { allowed: false, reason: 'exhausted', delayMs: 0 }
  }
  return { allowed: true, delayMs: retryDelayMs(attempt) }
}
