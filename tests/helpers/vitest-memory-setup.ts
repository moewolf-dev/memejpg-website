import { assertSystemMemoryAvailable, formatMemorySnapshot, getMinAvailableMemoryBytes } from '../e2e/helpers/system-memory'

/**
 * Vitest preflight before unit tests run. Mirrors Playwright's global setup:
 * accurate platform memory sampling (macOS memory_pressure / Linux MemAvailable),
 * fail fast with an environment precondition instead of letting jsdom/worker
 * OOM failures look like product regressions.
 */
export default function vitestMemorySetup(): void {
  const snapshot = assertSystemMemoryAvailable()
  const minimumMiB = Math.round(getMinAvailableMemoryBytes() / 1024 ** 2)
  console.log(`[preflight] Vitest ready: ${formatMemorySnapshot(snapshot)} · min ${minimumMiB} MiB`)
}
