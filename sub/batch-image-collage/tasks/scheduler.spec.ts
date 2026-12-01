import { describe, expect, it } from 'vitest'

import { DEFAULT_RESIDENT_PIXELS, MAX_CONCURRENCY, Scheduler } from './scheduler'

const MB = 1_000_000

function setup(options: { concurrency?: number; budget?: number } = {}) {
  return new Scheduler({
    concurrency: options.concurrency ?? MAX_CONCURRENCY,
    residentPixelBudget: options.budget ?? DEFAULT_RESIDENT_PIXELS,
    now: () => 1,
  })
}

describe('scheduler basics', () => {
  it('starts jobs in FIFO order', () => {
    const scheduler = setup()
    scheduler.submit({ id: 'a', cost: { decodePixels: MB } })
    scheduler.submit({ id: 'b', cost: { decodePixels: MB } })
    scheduler.submit({ id: 'c', cost: { decodePixels: MB } })

    expect(scheduler.startNext()?.id).toBe('a')
    expect(scheduler.startNext()?.id).toBe('b')
    expect(scheduler.startNext()?.id).toBe('c')
    expect(scheduler.startNext()).toBeUndefined()
  })

  it('never exceeds the concurrency limit', () => {
    const scheduler = setup({ concurrency: 3 })
    for (const id of ['a', 'b', 'c', 'd']) scheduler.submit({ id, cost: { decodePixels: MB } })

    expect(scheduler.startNext()?.id).toBe('a')
    expect(scheduler.startNext()?.id).toBe('b')
    expect(scheduler.startNext()?.id).toBe('c')
    expect(scheduler.startNext()).toBeUndefined()
    expect(scheduler.runningCount).toBe(3)
    expect(scheduler.queuedCount).toBe(1)

    scheduler.finish('a')
    expect(scheduler.startNext()?.id).toBe('d')
  })

  it('clamps the concurrency limit to 1..3', () => {
    const scheduler = setup({ concurrency: 9 })
    expect(scheduler.concurrencyLimit).toBe(3)
    scheduler.setConcurrency(0)
    expect(scheduler.concurrencyLimit).toBe(1)
    scheduler.setConcurrency(Number.NaN)
    expect(scheduler.concurrencyLimit).toBe(3)
  })

  it('rejects duplicate job ids', () => {
    const scheduler = setup()
    scheduler.submit({ id: 'a', cost: { decodePixels: 1 } })
    expect(() => scheduler.submit({ id: 'a', cost: { decodePixels: 1 } })).toThrow(/duplicate job id/)
  })

  it('reports queue position and a snapshot', () => {
    const scheduler = setup({ concurrency: 1 })
    scheduler.submit({ id: 'a', cost: { decodePixels: MB } })
    scheduler.submit({ id: 'b', cost: { decodePixels: MB } })
    scheduler.startNext()

    expect(scheduler.queuePosition('b')).toBe(1)
    expect(scheduler.queuePosition('a')).toBe(0)

    const snapshot = scheduler.snapshot()
    expect(snapshot.running.map((job) => job.id)).toEqual(['a'])
    expect(snapshot.queued).toEqual([{ id: 'b', groupId: 'b', position: 1 }])
  })
})

describe('group serialisation', () => {
  it('runs at most one job per group', () => {
    const scheduler = setup({ concurrency: 3 })
    scheduler.submit({ id: 'a1', groupId: 'a', cost: { decodePixels: MB } })
    scheduler.submit({ id: 'a2', groupId: 'a', cost: { decodePixels: MB } })
    scheduler.submit({ id: 'b1', groupId: 'b', cost: { decodePixels: MB } })

    expect(scheduler.startNext()?.id).toBe('a1')
    expect(scheduler.startNext()?.id).toBe('b1')
    // a2 must wait even though a slot is free.
    expect(scheduler.startNext()).toBeUndefined()

    scheduler.finish('a1')
    expect(scheduler.startNext()?.id).toBe('a2')
  })
})

describe('pinning', () => {
  it('moves a pinned job to the front', () => {
    const scheduler = setup({ concurrency: 1 })
    scheduler.submit({ id: 'a', cost: { decodePixels: MB } })
    scheduler.submit({ id: 'b', cost: { decodePixels: MB } })
    scheduler.submit({ id: 'c', cost: { decodePixels: MB } })

    expect(scheduler.pinNext('c')).toBe(true)
    expect(scheduler.startNext()?.id).toBe('c')
    expect(scheduler.pinNext('missing')).toBe(false)
  })

  it('reports the pinned job as first in the queue', () => {
    const scheduler = setup({ concurrency: 1 })
    scheduler.submit({ id: 'a', cost: { decodePixels: MB } })
    scheduler.submit({ id: 'b', cost: { decodePixels: MB } })
    scheduler.startNext() // a runs
    scheduler.pinNext('b')
    expect(scheduler.queuePosition('b')).toBe(1)
  })
})

describe('resource budget', () => {
  it('waits for budget instead of starting a job that would exceed it', () => {
    const scheduler = setup({ concurrency: 3, budget: 2 * MB })
    scheduler.submit({ id: 'a', cost: { decodePixels: 1.5 * MB } })
    scheduler.submit({ id: 'b', cost: { decodePixels: 1.5 * MB } })

    const first = scheduler.startNext()
    expect(first).toMatchObject({ id: 'a', downgraded: false })
    // a + b would be 3MB > 2MB and something is already running.
    expect(scheduler.startNext()).toBeUndefined()

    scheduler.finish('a')
    expect(scheduler.startNext()?.id).toBe('b')
  })

  it('starts anyway with downgraded=true rather than deadlocking', () => {
    const scheduler = setup({ concurrency: 3, budget: 1 * MB })
    scheduler.submit({ id: 'huge', cost: { decodePixels: 5 * MB } })

    const started = scheduler.startNext()
    expect(started).toMatchObject({ id: 'huge', downgraded: true })
    expect(scheduler.runningCount).toBe(1)
  })

  it('lowers the budget without interrupting running jobs', () => {
    const scheduler = setup({ concurrency: 3, budget: 10 * MB })
    scheduler.submit({ id: 'a', cost: { decodePixels: 4 * MB } })
    scheduler.submit({ id: 'b', cost: { decodePixels: 4 * MB } })

    expect(scheduler.startNext()?.id).toBe('a')
    scheduler.setResidentPixelBudget(4 * MB)
    expect(scheduler.runningCount).toBe(1)
    expect(scheduler.startNext()).toBeUndefined()
    expect(scheduler.residentPixelBudget).toBe(4 * MB)
  })

  it('allows jobs that fit exactly', () => {
    const scheduler = setup({ concurrency: 2, budget: 2 * MB })
    scheduler.submit({ id: 'a', cost: { decodePixels: 1 * MB } })
    scheduler.submit({ id: 'b', cost: { decodePixels: 1 * MB } })
    expect(scheduler.startNext()?.id).toBe('a')
    expect(scheduler.startNext()?.id).toBe('b')
  })
})

describe('cancellation', () => {
  it('removes a queued job immediately', () => {
    const scheduler = setup({ concurrency: 1 })
    scheduler.submit({ id: 'a', cost: { decodePixels: MB } })
    scheduler.submit({ id: 'b', cost: { decodePixels: MB } })

    expect(scheduler.cancel('b')).toBe('removed')
    expect(scheduler.queuedCount).toBe(1)
    expect(scheduler.queuePosition('b')).toBe(0)
    expect(scheduler.startNext()?.id).toBe('a')
  })

  it('flags a running job as cancelling and keeps it until it finishes', () => {
    const scheduler = setup({ concurrency: 1 })
    scheduler.submit({ id: 'a', cost: { decodePixels: MB } })
    scheduler.startNext()

    expect(scheduler.cancel('a')).toBe('cancelling')
    expect(scheduler.isCancelling('a')).toBe(true)
    expect(scheduler.runningCount).toBe(1)
    expect(scheduler.snapshot().running[0].cancelling).toBe(true)

    expect(scheduler.finish('a')).toBe(true)
    expect(scheduler.isCancelling('a')).toBe(false)
  })

  it('reports unknown ids', () => {
    expect(setup().cancel('nope')).toBe('not-found')
  })
})

describe('refresh and restore', () => {
  it('keeps queued metadata serialisable for a later session', () => {
    const scheduler = setup({ concurrency: 2 })
    scheduler.submit({ id: 'a', groupId: 'batch-1', cost: { decodePixels: MB, outputFiles: 3 } })
    scheduler.submit({ id: 'b', groupId: 'batch-1', cost: { decodePixels: 2 * MB } })

    const snapshot = scheduler.snapshot()
    const restored = JSON.parse(JSON.stringify(snapshot))
    expect(restored.queued).toHaveLength(2)
    expect(restored.queued[0]).toMatchObject({ id: 'a', groupId: 'batch-1', position: 1 })
    // File handles, bitmaps and Worker refs are deliberately absent.
    expect(Object.keys(restored.queued[0]).sort()).toEqual(['groupId', 'id', 'position'])
  })
})
