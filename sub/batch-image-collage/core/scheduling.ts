/**
 * Main-thread scheduling (F-15).
 *
 * A collage can decode dozens of images. Without an explicit yield the page stops
 * painting and the UI looks hung — the exact failure we refuse to ship. This
 * helper turns "a long loop" into "a long loop that hands control back at a
 * budget", and it is testable without a browser because the clock and the sleep
 * function are injected.
 */

export interface YieldOptions {
  /** How long the loop may run before yielding, in milliseconds. */
  budgetMs?: number
  /** Macrotask scheduler; defaults to setTimeout(0). */
  sleep?: () => Promise<void>
  /** Monotonic clock; defaults to performance.now() when available. */
  now?: () => number
}

export const DEFAULT_YIELD_BUDGET_MS = 12

function defaultSleep(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

function defaultNow(): number {
  const scope = globalThis as unknown as { performance?: { now?: () => number } }
  return scope.performance?.now ? scope.performance.now() : Date.now()
}

export interface Yielder {
  /** Yields when the budget is exhausted. Safe to call in every iteration. */
  maybeYield(): Promise<void>
  /** Number of times it actually yielded (useful for tests and diagnostics). */
  readonly yields: number
  /** Milliseconds spent working since the last yield. */
  elapsed(): number
}

export function createYielder(options: YieldOptions = {}): Yielder {
  const budget = Math.max(1, options.budgetMs ?? DEFAULT_YIELD_BUDGET_MS)
  const sleep = options.sleep ?? defaultSleep
  const now = options.now ?? defaultNow
  let windowStart = now()
  let yields = 0

  return {
    async maybeYield(): Promise<void> {
      if (now() - windowStart < budget) return
      yields += 1
      await sleep()
      windowStart = now()
    },
    get yields(): number {
      return yields
    },
    elapsed(): number {
      return now() - windowStart
    },
  }
}

/**
 * Runs a list of async jobs sequentially, yielding between items. Used for the
 * decode loop; rendering itself is a single paint call and cannot be split
 * without striped rendering (E-13).
 */
export async function forEachYielding<T>(
  items: readonly T[],
  run: (item: T, index: number) => Promise<void>,
  yielder: Yielder = createYielder(),
): Promise<void> {
  for (const [index, item] of items.entries()) {
    await run(item, index)
    await yielder.maybeYield()
  }
}
