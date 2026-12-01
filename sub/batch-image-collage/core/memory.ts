/**
 * Memory observation (F-16).
 *
 * Two levels of fidelity, in order of preference:
 * 1. `performance.measureUserAgentSpecificMemory()` — precise, Chromium only, and
 *    only in cross-origin-isolated pages;
 * 2. `performance.memory.usedJSHeapSize` — Chromium only, coarse;
 * 3. an estimate from decoded pixels — always available.
 *
 * The estimate exists so the diagnostics panel is useful on Safari and Firefox
 * instead of showing "unknown".
 */

export interface MemoryEnvironment {
  performance?: {
    memory?: { usedJSHeapSize?: number }
    measureUserAgentSpecificMemory?: () => Promise<{ bytes?: number }>
  }
}

export interface MemorySample {
  kind: 'measured' | 'heap' | 'estimated'
  bytes: number
  /** Pixels decoded so far; the basis of the estimate. */
  decodedPixels: number
}

/** Bytes per RGBA pixel. */
export const BYTES_PER_PIXEL = 4

export function estimateBytes(decodedPixels: number): number {
  if (!Number.isFinite(decodedPixels) || decodedPixels <= 0) return 0
  return Math.round(decodedPixels) * BYTES_PER_PIXEL
}

/** Synchronous sample: heap when available, estimate otherwise. */
export function sampleMemorySync(
  decodedPixels: number,
  env: MemoryEnvironment = globalThis as MemoryEnvironment,
): MemorySample {
  const used = env.performance?.memory?.usedJSHeapSize
  if (typeof used === 'number' && Number.isFinite(used) && used > 0) {
    return { kind: 'heap', bytes: used, decodedPixels }
  }
  return { kind: 'estimated', bytes: estimateBytes(decodedPixels), decodedPixels }
}

/**
 * Asynchronous sample that prefers the precise API. Never throws: a rejected or
 * missing measurement falls back to the synchronous path.
 */
export async function sampleMemory(
  decodedPixels: number,
  env: MemoryEnvironment = globalThis as MemoryEnvironment,
): Promise<MemorySample> {
  const measure = env.performance?.measureUserAgentSpecificMemory
  if (typeof measure === 'function') {
    try {
      const result = await measure.call(env.performance)
      if (typeof result?.bytes === 'number' && Number.isFinite(result.bytes) && result.bytes > 0) {
        return { kind: 'measured', bytes: result.bytes, decodedPixels }
      }
    } catch {
      // Fall through: the API is unavailable or blocked by isolation rules.
    }
  }
  return sampleMemorySync(decodedPixels, env)
}

/** Human-readable size for diagnostics, e.g. "12.3 MB". */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value >= 10 || unit === 0 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`
}
