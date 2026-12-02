/**
 * Throttling and audit trail for the page API (J-14).
 *
 * Two rules drive the design:
 *
 * 1. An AI tool can call in a loop; the page must not become unusable because of it.
 *    Calls are bucketed by cost — starting a job is expensive, reading is cheap.
 * 2. The audit trail must be useful *and* safe. It records method, outcome, error
 *    code and duration, and never records arguments: a configure payload can contain
 *    a file name, and a file name can contain a user path.
 */

export interface AuditEvent {
  at: number
  method: string
  ok: boolean
  code?: string
  durationMs: number
}

export interface GuardOptions {
  windowMs?: number
  maxReads?: number
  maxWrites?: number
  maxExpensive?: number
  /** Configure payloads larger than this are rejected outright. */
  maxPayloadBytes?: number
  /** Ring buffer size for audit events. */
  maxEvents?: number
}

const DEFAULTS: Required<GuardOptions> = {
  windowMs: 60_000,
  maxReads: 240,
  maxWrites: 60,
  maxExpensive: 10,
  maxPayloadBytes: 64 * 1024,
  maxEvents: 50,
}

/** Methods that start or stop real work. */
const EXPENSIVE = new Set(['generate', 'cancel'])
const WRITES = new Set(['configure'])
const READS = new Set(['capabilities', 'getConfig', 'getJob', 'getLastError', 'schema', 'audit'])

export interface GuardResult {
  allowed: boolean
  reason?: 'throttled' | 'payload-too-large'
  retryAfterMs?: number
}

export class AutomationGuard {
  private readonly options: Required<GuardOptions>
  private readonly hits = new Map<string, number[]>()
  private readonly events: AuditEvent[] = []

  constructor(options: GuardOptions = {}) {
    this.options = { ...DEFAULTS, ...options }
  }

  private limitFor(method: string): number {
    if (EXPENSIVE.has(method)) return this.options.maxExpensive
    if (WRITES.has(method)) return this.options.maxWrites
    if (READS.has(method)) return this.options.maxReads
    return this.options.maxWrites
  }

  /** Sliding-window check. Rejected calls do not consume quota. */
  check(method: string, now = Date.now()): GuardResult {
    const limit = this.limitFor(method)
    const stamps = (this.hits.get(method) ?? []).filter((stamp) => now - stamp < this.options.windowMs)
    this.hits.set(method, stamps)
    if (stamps.length >= limit) {
      return { allowed: false, reason: 'throttled', retryAfterMs: this.options.windowMs - (now - stamps[0]) }
    }
    stamps.push(now)
    return { allowed: true }
  }

  /** Rejects oversized configure payloads before they reach the config parser. */
  checkPayload(method: string, argument: unknown): GuardResult {
    if (method !== 'configure') return { allowed: true }
    let size = 0
    try {
      size = JSON.stringify(argument ?? {}).length
    } catch {
      return { allowed: false, reason: 'payload-too-large' }
    }
    if (size > this.options.maxPayloadBytes) return { allowed: false, reason: 'payload-too-large' }
    return { allowed: true }
  }

  /**
   * Records an outcome. Arguments are deliberately not accepted, so nothing can leak
   * into the trail by accident.
   */
  record(event: AuditEvent): void {
    this.events.push({
      at: event.at,
      method: event.method,
      ok: event.ok,
      ...(event.code ? { code: event.code } : {}),
      durationMs: event.durationMs,
    })
    if (this.events.length > this.options.maxEvents) this.events.splice(0, this.events.length - this.options.maxEvents)
  }

  /** Copy of the trail, newest last. */
  trail(): AuditEvent[] {
    return this.events.map((event) => ({ ...event }))
  }

  reset(): void {
    this.hits.clear()
    this.events.length = 0
  }
}
