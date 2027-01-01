import { assertLegacyScreenshotPath } from './helpers/capture-safety'
import { assertSystemMemoryAvailable, formatMemorySnapshot, getMinAvailableMemoryBytes } from './helpers/system-memory'

/**
 * Runs once before any Playwright worker or browser launches.
 *
 * 1. Capture-safety preflight: legacy Chromium screenshot path must be forced.
 * 2. Local memory preflight: if available system memory is below the threshold
 *    (TEST_MIN_AVAILABLE_MEMORY_MIB, default 1536 MiB), fail fast with an explicit
 *    environment error. No browser is launched and no test is reported as a
 *    product regression because the machine is under memory pressure.
 */
export default async function globalSetup(): Promise<void> {
  assertLegacyScreenshotPath()
  const snapshot = assertSystemMemoryAvailable()
  const minimumMiB = Math.round(getMinAvailableMemoryBytes() / 1024 ** 2)
  console.log(
    `[preflight] Playwright ready: ${formatMemorySnapshot(snapshot)} · min ${minimumMiB} MiB · headless + capture-off + legacy screenshot path`,
  )
}
