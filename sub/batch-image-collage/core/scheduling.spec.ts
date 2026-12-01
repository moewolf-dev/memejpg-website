import { describe, expect, it } from 'vitest'

import { DEFAULT_YIELD_BUDGET_MS, createYielder, forEachYielding } from './scheduling'

/** Fake clock so the budget behaviour is deterministic. */
function fakeClock() {
  let time = 0
  return {
    now: () => time,
    advance: (ms: number) => {
      time += ms
    },
  }
}

describe('createYielder', () => {
  it('does not yield before the budget is spent', async () => {
    const clock = fakeClock()
    let slept = 0
    const yielder = createYielder({
      budgetMs: 10,
      now: clock.now,
      sleep: async () => {
        slept += 1
      },
    })

    clock.advance(5)
    await yielder.maybeYield()
    expect(slept).toBe(0)
    expect(yielder.yields).toBe(0)
  })

  it('yields once the budget is exceeded', async () => {
    const clock = fakeClock()
    let slept = 0
    const yielder = createYielder({
      budgetMs: 10,
      now: clock.now,
      sleep: async () => {
        slept += 1
      },
    })

    clock.advance(11)
    await yielder.maybeYield()
    expect(slept).toBe(1)
    expect(yielder.yields).toBe(1)
  })

  it('resets the window after yielding', async () => {
    const clock = fakeClock()
    let slept = 0
    const yielder = createYielder({
      budgetMs: 10,
      now: clock.now,
      sleep: async () => {
        slept += 1
      },
    })

    clock.advance(11)
    await yielder.maybeYield()
    clock.advance(5)
    await yielder.maybeYield()
    expect(slept).toBe(1)
    expect(yielder.elapsed()).toBe(5)
  })

  it('uses a sane default budget', () => {
    expect(DEFAULT_YIELD_BUDGET_MS).toBeGreaterThan(0)
    expect(DEFAULT_YIELD_BUDGET_MS).toBeLessThanOrEqual(16)
  })
})

describe('forEachYielding', () => {
  it('runs every item in order and yields between them', async () => {
    const clock = fakeClock()
    let slept = 0
    const seen: number[] = []
    const yielder = createYielder({
      budgetMs: 1,
      now: clock.now,
      sleep: async () => {
        slept += 1
      },
    })

    await forEachYielding(
      [1, 2, 3],
      async (item) => {
        seen.push(item)
        clock.advance(2)
      },
      yielder,
    )

    expect(seen).toEqual([1, 2, 3])
    expect(slept).toBe(3)
  })

  it('propagates a failure instead of swallowing it', async () => {
    let ran = 0
    await expect(
      forEachYielding(
        [1, 2],
        async (item) => {
          ran += 1
          if (item === 2) throw new Error('boom')
        },
        createYielder({ sleep: async () => undefined, now: () => 0 }),
      ),
    ).rejects.toThrow('boom')
    expect(ran).toBe(2)
  })

  it('handles an empty list', async () => {
    await expect(forEachYielding([], async () => undefined)).resolves.toBeUndefined()
  })
})
