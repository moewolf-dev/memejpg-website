import { describe, expect, it } from 'vitest'

import { AutomationGuard } from './guard'

describe('automation guard (J-14)', () => {
  it('allows calls under the limit and throttles the expensive ones', () => {
    const guard = new AutomationGuard({ maxExpensive: 2, windowMs: 1000 })
    expect(guard.check('generate', 0).allowed).toBe(true)
    expect(guard.check('generate', 10).allowed).toBe(true)
    const third = guard.check('generate', 20)
    expect(third.allowed).toBe(false)
    expect(third.reason).toBe('throttled')
    expect(third.retryAfterMs).toBeGreaterThan(0)
    // Reads have their own, much larger bucket.
    expect(guard.check('capabilities', 30).allowed).toBe(true)
  })

  it('frees quota once the window slides', () => {
    const guard = new AutomationGuard({ maxExpensive: 1, windowMs: 100 })
    expect(guard.check('generate', 0).allowed).toBe(true)
    expect(guard.check('generate', 50).allowed).toBe(false)
    expect(guard.check('generate', 101).allowed).toBe(true)
  })

  it('does not consume quota for rejected calls', () => {
    const guard = new AutomationGuard({ maxExpensive: 1, windowMs: 1000 })
    guard.check('generate', 0)
    guard.check('generate', 1)
    // Still exactly one hit recorded, so the window empties on schedule.
    expect(guard.check('generate', 1001).allowed).toBe(true)
  })

  it('rejects an oversized configure payload before parsing', () => {
    const guard = new AutomationGuard({ maxPayloadBytes: 32 })
    expect(guard.checkPayload('configure', { layoutId: 'wave-curve' }).allowed).toBe(true)
    const big = guard.checkPayload('configure', { layoutParams: { x: 'a'.repeat(64) } })
    expect(big.allowed).toBe(false)
    expect(big.reason).toBe('payload-too-large')
    // Other methods are not subject to the payload rule.
    expect(guard.checkPayload('generate', { big: 'x'.repeat(64) }).allowed).toBe(true)
  })

  it('keeps an audit trail without arguments', () => {
    const guard = new AutomationGuard({ maxEvents: 3 })
    guard.record({ at: 1, method: 'configure', ok: true, durationMs: 2 })
    guard.record({ at: 2, method: 'generate', ok: false, code: 'COL-7003', durationMs: 5 })

    const trail = guard.trail()
    expect(trail).toHaveLength(2)
    expect(trail[1]).toEqual({ at: 2, method: 'generate', ok: false, code: 'COL-7003', durationMs: 5 })
    // No argument-shaped keys anywhere.
    for (const event of trail) {
      expect(Object.keys(event).sort()).toEqual(
        Object.keys(event).filter((key) => ['at', 'method', 'ok', 'code', 'durationMs'].includes(key)).sort(),
      )
    }
  })

  it('caps the trail so a chatty tool cannot grow memory', () => {
    const guard = new AutomationGuard({ maxEvents: 3 })
    for (let index = 0; index < 10; index += 1) {
      guard.record({ at: index, method: 'capabilities', ok: true, durationMs: 1 })
    }
    const trail = guard.trail()
    expect(trail).toHaveLength(3)
    expect(trail.map((event) => event.at)).toEqual([7, 8, 9])
  })

  it('returns a copy, so callers cannot mutate the trail', () => {
    const guard = new AutomationGuard()
    guard.record({ at: 1, method: 'schema', ok: true, durationMs: 1 })
    guard.trail()[0].method = 'tampered'
    expect(guard.trail()[0].method).toBe('schema')
  })
})
