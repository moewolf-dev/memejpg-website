/**
 * Standalone test-memory precondition check.
 *
 * Uses the same accurate platform sampler as Playwright/Vitest global setup:
 * macOS `memory_pressure -Q` (fallback `vm_stat`), Linux `/proc/meminfo`
 * `MemAvailable`, other OS `os.freemem()`. Never trusts macOS `os.freemem()`
 * alone (file cache makes it look nearly exhausted while memory is available).
 *
 * Exit code 1 means available memory is below TEST_MIN_AVAILABLE_MEMORY_MIB
 * (default 1536 MiB). Override with TEST_MIN_AVAILABLE_MEMORY_MIB=<MiB>; set
 * 0 only when intentionally disabling the check.
 */
import {
  assertSystemMemoryAvailable,
  formatMemorySnapshot,
  getMinAvailableMemoryBytes,
} from '../tests/e2e/helpers/system-memory.ts'

try {
  const snapshot = assertSystemMemoryAvailable()
  const minimumMiB = Math.round(getMinAvailableMemoryBytes() / 1024 ** 2)
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify({ ok: true, minimumMiB, snapshot }))
  } else {
    console.log(`check-test-memory: OK — ${formatMemorySnapshot(snapshot)} (min ${minimumMiB} MiB)`)
  }
} catch (error) {
  const message = error instanceof Error ? error.message : String(error)
  console.error(`check-test-memory: FAILED — ${message}`)
  process.exit(1)
}
