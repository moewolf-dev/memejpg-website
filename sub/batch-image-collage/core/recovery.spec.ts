import { describe, expect, it } from 'vitest'

import { createDefaultConfig } from '../types/config'
import {
  DOWNGRADE_TARGET_EDGE,
  MAX_RETRIES,
  canRetry,
  retryDelayMs,
  suggestDowngrade,
} from './recovery'

describe('suggestDowngrade', () => {
  it('shrinks the long edge to the fallback size for size failures', () => {
    const config = createDefaultConfig({ output: { width: 4096, height: 4096 } })
    const downgrade = suggestDowngrade(config, 'COL-2002')
    expect(downgrade?.edge).toBe(DOWNGRADE_TARGET_EDGE)
    expect(downgrade?.patch.output).toEqual({ width: 2048, height: 2048 })
  })

  it('preserves the aspect ratio', () => {
    const config = createDefaultConfig({ output: { width: 4096, height: 2048 } })
    expect(suggestDowngrade(config, 'COL-2002')?.patch.output).toEqual({ width: 2048, height: 1024 })
  })

  it('does not suggest shrinking when already at or below the target', () => {
    const config = createDefaultConfig({ output: { width: 1440, height: 1440 } })
    expect(suggestDowngrade(config, 'COL-2002')).toBeNull()
  })

  it('ignores failures that shrinking cannot fix', () => {
    const config = createDefaultConfig({ output: { width: 4096, height: 4096 } })
    expect(suggestDowngrade(config, 'COL-5004')).toBeNull() // insufficient assets
    expect(suggestDowngrade(config, 'COL-7001')).toBeNull() // schema
    expect(suggestDowngrade(config, 'not-a-code')).toBeNull()
  })

  it('ignores non-resource categories', () => {
    // COL-3001 is a directory/permission failure.
    expect(suggestDowngrade(createDefaultConfig({ output: { width: 4096, height: 4096 } }), 'COL-3001')).toBeNull()
  })
})

describe('retryDelayMs', () => {
  it('backs off exponentially and caps', () => {
    expect(retryDelayMs(1)).toBe(500)
    expect(retryDelayMs(2)).toBe(1000)
    expect(retryDelayMs(3)).toBe(2000)
    expect(retryDelayMs(10)).toBe(8000)
  })

  it('treats nonsense attempts as the first', () => {
    expect(retryDelayMs(0)).toBe(500)
    expect(retryDelayMs(-3)).toBe(500)
  })
})

describe('canRetry', () => {
  it('allows retries for retryable codes until the cap', () => {
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
      const decision = canRetry('COL-2002', attempt)
      expect(decision.allowed, String(attempt)).toBe(true)
      expect(decision.delayMs).toBeGreaterThan(0)
    }
  })

  it('stops after the retry cap', () => {
    expect(canRetry('COL-2002', MAX_RETRIES + 1)).toEqual({
      allowed: false,
      reason: 'exhausted',
      delayMs: 0,
    })
  })

  it('refuses non-retryable failures immediately', () => {
    expect(canRetry('COL-7001', 1)).toEqual({ allowed: false, reason: 'not-retryable', delayMs: 0 })
    expect(canRetry('unknown', 1).allowed).toBe(false)
  })

  it('treats "not enough images" as retryable: the user can add more and re-run', () => {
    expect(canRetry('COL-5004', 1).allowed).toBe(true)
  })
})
