import { describe, expect, it } from 'vitest'

import {
  HEARTBEAT_STALL_MS,
  HeartbeatMonitor,
  computeProgress,
  estimateEta,
  formatDuration,
} from './progress'

describe('computeProgress', () => {
  it('reports a percentage when a total is known', () => {
    const snapshot = computeProgress({
      stage: 'rendering',
      current: 25,
      total: 50,
      startedAt: 0,
      now: 5000,
    })
    expect(snapshot.percent).toBe(50)
    expect(snapshot.elapsedMs).toBe(5000)
    expect(snapshot.eta).toEqual({ kind: 'estimate', remainingMs: 5000 })
    expect(snapshot.summary).toContain('[rendering]')
    expect(snapshot.summary).toContain('25/50')
    expect(snapshot.summary).toContain('50%')
  })

  it('reports null percent when the stage has no total', () => {
    const snapshot = computeProgress({ stage: 'validating', startedAt: 0, now: 1200 })
    expect(snapshot.percent).toBeNull()
    expect(snapshot.eta).toEqual({ kind: 'unknown' })
    expect(snapshot.summary).toBe('[validating] elapsed 1s')
  })

  it('clamps a runaway current value', () => {
    const snapshot = computeProgress({ stage: 'encoding', current: 12, total: 10, startedAt: 0, now: 2000 })
    expect(snapshot.percent).toBe(100)
    expect(snapshot.eta).toEqual({ kind: 'estimate', remainingMs: 0 })
  })

  it('never reports a negative elapsed time', () => {
    const snapshot = computeProgress({ stage: 'preparing', startedAt: 1000, now: 500 })
    expect(snapshot.elapsedMs).toBe(0)
  })

  it('exposes the queue position', () => {
    expect(computeProgress({ stage: 'queued', startedAt: 0, now: 0, queuePosition: 3 }).queuePosition).toBe(3)
  })
})

describe('estimateEta', () => {
  it('refuses to guess without enough signal', () => {
    expect(estimateEta(null, 5000, 5)).toEqual({ kind: 'unknown' })
    expect(estimateEta(0, 5000, 0)).toEqual({ kind: 'unknown' })
    expect(estimateEta(10, 500, 1)).toEqual({ kind: 'unknown' })
    expect(estimateEta(Number.NaN, 5000, 1)).toEqual({ kind: 'unknown' })
  })

  it('extrapolates linearly once there is signal', () => {
    expect(estimateEta(25, 4000, 25)).toEqual({ kind: 'estimate', remainingMs: 12_000 })
    expect(estimateEta(100, 4000, 100)).toEqual({ kind: 'estimate', remainingMs: 0 })
  })
})

describe('formatDuration', () => {
  it('formats seconds and minutes', () => {
    expect(formatDuration(0)).toBe('0s')
    expect(formatDuration(999)).toBe('1s')
    expect(formatDuration(59_000)).toBe('59s')
    expect(formatDuration(60_000)).toBe('1m')
    expect(formatDuration(125_000)).toBe('2m 5s')
    expect(formatDuration(-5)).toBe('0s')
  })
})

describe('HeartbeatMonitor', () => {
  function monitor(startAt = 0) {
    let now = startAt
    const clock = {
      advance(ms: number) {
        now += ms
      },
      now: () => now,
    }
    const heartbeat = new HeartbeatMonitor({ now: clock.now })
    return { heartbeat, clock }
  }

  it('starts in the waiting state', () => {
    const { heartbeat } = monitor()
    expect(heartbeat.status()).toBe('waiting')
    expect(heartbeat.lastBeatAt).toBeNull()
    expect(heartbeat.isDue()).toBe(true)
  })

  it('is ok right after a beat and due again after the interval', () => {
    const { heartbeat, clock } = monitor()
    heartbeat.beat()
    expect(heartbeat.status()).toBe('ok')
    expect(heartbeat.beatCount).toBe(1)

    clock.advance(HEARTBEAT_STALL_MS - 1)
    expect(heartbeat.status()).toBe('ok')
    expect(heartbeat.isDue()).toBe(true)
  })

  it('turns stalled at the ten second threshold', () => {
    const { heartbeat, clock } = monitor()
    heartbeat.beat()
    clock.advance(HEARTBEAT_STALL_MS)
    expect(heartbeat.status()).toBe('stalled')
    expect(heartbeat.silentFor()).toBeGreaterThanOrEqual(HEARTBEAT_STALL_MS)
  })

  it('recovers after a late beat', () => {
    const { heartbeat, clock } = monitor()
    heartbeat.beat()
    clock.advance(HEARTBEAT_STALL_MS * 2)
    expect(heartbeat.status()).toBe('stalled')
    heartbeat.beat()
    expect(heartbeat.status()).toBe('ok')
  })

  it('uses the documented defaults', () => {
    const { heartbeat } = monitor()
    expect(heartbeat.interval).toBe(3000)
    expect(heartbeat.stallThreshold).toBe(10_000)
  })
})
