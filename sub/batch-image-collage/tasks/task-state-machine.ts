/**
 * Task state machine (§4.3).
 *
 * Every long operation in the tool (generate one image, generate a batch, export
 * a ZIP) moves through these states. Illegal transitions throw instead of being
 * silently ignored: a UI bug that tries `succeeded → rendering` must fail loudly
 * in development rather than resurrect a finished task.
 */

export type TaskState =
  | 'draft'
  | 'queued'
  | 'validating'
  | 'preparing'
  | 'rendering'
  | 'paused'
  | 'encoding'
  | 'writing'
  | 'succeeded'
  | 'failed'
  | 'cancelled'

export const TASK_STATES: readonly TaskState[] = [
  'draft',
  'queued',
  'validating',
  'preparing',
  'rendering',
  'paused',
  'encoding',
  'writing',
  'succeeded',
  'failed',
  'cancelled',
]

export const TERMINAL_STATES: readonly TaskState[] = ['succeeded', 'failed', 'cancelled']

/** States in which CPU-heavy work is allowed to be interrupted. */
export const CANCELLABLE_STATES: readonly TaskState[] = [
  'queued',
  'validating',
  'preparing',
  'rendering',
  'paused',
  'encoding',
  'writing',
]

export const TRANSITIONS: Record<TaskState, readonly TaskState[]> = {
  draft: ['queued', 'cancelled'],
  queued: ['validating', 'cancelled'],
  validating: ['preparing', 'failed', 'cancelled'],
  preparing: ['rendering', 'failed', 'cancelled'],
  rendering: ['encoding', 'paused', 'failed', 'cancelled'],
  paused: ['rendering', 'cancelled', 'failed'],
  encoding: ['writing', 'failed', 'cancelled'],
  writing: ['succeeded', 'failed', 'cancelled'],
  succeeded: [],
  failed: [],
  cancelled: [],
}

export interface TransitionRecord {
  from: TaskState
  to: TaskState
  at: number
  reason?: string
}

export function isTerminal(state: TaskState): boolean {
  return TERMINAL_STATES.includes(state)
}

export function canTransition(from: TaskState, to: TaskState): boolean {
  return TRANSITIONS[from].includes(to)
}

export class IllegalTransitionError extends Error {
  readonly from: TaskState
  readonly to: TaskState

  constructor(from: TaskState, to: TaskState) {
    super(`illegal task transition: ${from} -> ${to}`)
    this.name = 'IllegalTransitionError'
    this.from = from
    this.to = to
  }
}

export interface StateMachineOptions {
  /** Injectable clock so tests do not depend on wall time. */
  now?: () => number
  initial?: TaskState
}

export class TaskStateMachine {
  private current: TaskState
  private readonly records: TransitionRecord[] = []
  private readonly now: () => number

  constructor(options: StateMachineOptions = {}) {
    this.current = options.initial ?? 'draft'
    this.now = options.now ?? Date.now
  }

  get state(): TaskState {
    return this.current
  }

  get history(): readonly TransitionRecord[] {
    return this.records
  }

  can(to: TaskState): boolean {
    return canTransition(this.current, to)
  }

  /** Applies a transition or throws `IllegalTransitionError`. */
  transition(to: TaskState, reason?: string): TransitionRecord {
    if (!this.can(to)) throw new IllegalTransitionError(this.current, to)
    const record: TransitionRecord = { from: this.current, to, at: this.now(), reason }
    this.records.push(record)
    this.current = to
    return record
  }

  /** Attempts a transition, returning false instead of throwing. */
  tryTransition(to: TaskState, reason?: string): boolean {
    if (!this.can(to)) return false
    this.transition(to, reason)
    return true
  }

  /** Convenience for the failure path: `failed` is reachable from most states. */
  fail(reason: string): boolean {
    return this.tryTransition('failed', reason)
  }

  /** Cancels from any cancellable state; returns false when too late. */
  cancel(reason = 'user'): boolean {
    if (!CANCELLABLE_STATES.includes(this.current)) return false
    return this.tryTransition('cancelled', reason)
  }

  get isTerminal(): boolean {
    return isTerminal(this.current)
  }

  get isCancellable(): boolean {
    return CANCELLABLE_STATES.includes(this.current)
  }
}
