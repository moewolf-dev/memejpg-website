import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { freemem, totalmem } from 'node:os'

/**
 * Local system-memory precondition for tests.
 *
 * Why this exists:
 * Browser and performance tests (especially memory/heap-growth and long privacy
 * audits) can fail, crash or time out when the machine is under memory pressure.
 * Those failures are infrastructure conditions, not product regressions. Checking
 * available memory before launching browsers prevents misclassification.
 *
 * Platform accuracy matters:
 * - Never use `os.freemem()` alone on macOS: inactive/file-backed cache is counted
 *   as used and free pages can read ~0.06 GiB while macOS reports ~70% available.
 * - macOS: use `memory_pressure -Q` free percentage; fall back to `vm_stat`
 *   (free + inactive + speculative + purgeable pages) then `os.freemem()`.
 * - Linux: use `/proc/meminfo` `MemAvailable`; fall back to `os.freemem()`.
 * - Other platforms: `os.freemem()`.
 *
 * Override threshold with TEST_MIN_AVAILABLE_MEMORY_MIB (default 1536 MiB;
 * 0 explicitly disables the check). Enforcement points:
 * - Playwright global setup (`tests/e2e/global-setup.ts`) fails fast before any
 *   project browser launches.
 * - Vitest global setup (`tests/helpers/vitest-memory-setup.ts`) fails fast before
 *   unit tests run.
 * - Memory/performance/stress and long privacy specs re-check at test start with
 *   `test.skip`, so mid-session pressure is reported as a precondition skip rather
 *   than a product failure.
 * - `npm run check:memory` prints the live snapshot for preflight diagnostics.
 */
export const MIN_AVAILABLE_MEMORY_ENV = 'TEST_MIN_AVAILABLE_MEMORY_MIB'
export const DEFAULT_MIN_AVAILABLE_MEMORY_MIB = 1536

export type MemorySource = 'memory_pressure' | 'vm_stat' | 'proc_meminfo' | 'os_freemem'

export interface SystemMemorySnapshot {
  platform: NodeJS.Platform
  source: MemorySource
  totalBytes: number
  availableBytes: number
  availablePercent: number
  swapTotalBytes?: number
  swapUsedBytes?: number
}

export interface VmStatSample {
  pageSize: number
  freePages: number
  inactivePages: number
  speculativePages: number
  purgeablePages: number
}

export interface ProcMeminfoSample {
  totalBytes?: number
  availableBytes?: number
  swapTotalBytes?: number
  swapUsedBytes?: number
}

/** Parse `memory_pressure -Q` output ("System-wide memory free percentage: 71%"). */
export function parseMemoryPressureOutput(output: string, totalBytes: number): number | null {
  const match = /System-wide memory free percentage:\s*(\d+(?:\.\d+)?)%/i.exec(output)
  if (!match) return null
  const percent = Math.max(0, Math.min(100, Number(match[1])))
  if (!Number.isFinite(percent)) return null
  return Math.round((totalBytes * percent) / 100)
}

/** Parse macOS `vm_stat` output into page counts. */
export function parseVmStatOutput(output: string): VmStatSample | null {
  const pageSizeMatch = /page size of\s+(\d+)\s+bytes/i.exec(output)
  if (!pageSizeMatch) return null
  const pageSize = Number(pageSizeMatch[1])
  if (!Number.isFinite(pageSize) || pageSize <= 0) return null
  const pages = (label: string): number => {
    const match = new RegExp(`^Pages\\s+${label}:\\s+(\\d+)\\.?`, 'im').exec(output)
    return match ? Number(match[1]) : 0
  }
  return {
    pageSize,
    freePages: pages('free'),
    inactivePages: pages('inactive'),
    speculativePages: pages('speculative'),
    purgeablePages: pages('purgeable'),
  }
}

/** Conservative available bytes from `vm_stat`: free + inactive + speculative + purgeable. */
export function vmStatAvailableBytes(sample: VmStatSample, totalBytes: number): number {
  const pages = sample.freePages + sample.inactivePages + sample.speculativePages + sample.purgeablePages
  const bytes = Math.max(0, pages) * sample.pageSize
  return Math.min(totalBytes, Math.round(bytes))
}

/** Parse Linux `/proc/meminfo` (kB values). */
export function parseProcMeminfoOutput(output: string): ProcMeminfoSample | null {
  const value = (key: string): number | undefined => {
    const match = new RegExp(`^${key}:\\s+(\\d+)\\s+kB$`, 'm').exec(output)
    return match ? Number(match[1]) * 1024 : undefined
  }
  const totalBytes = value('MemTotal')
  const availableBytes = value('MemAvailable')
  if (totalBytes === undefined && availableBytes === undefined) return null
  const swapTotalBytes = value('SwapTotal')
  const swapFreeBytes = value('SwapFree')
  return {
    totalBytes,
    availableBytes,
    swapTotalBytes,
    swapUsedBytes:
      swapTotalBytes !== undefined && swapFreeBytes !== undefined
        ? Math.max(0, swapTotalBytes - swapFreeBytes)
        : undefined,
  }
}

/** Parse macOS `sysctl -n vm.swapusage` (e.g. "total = 2048.00M used = 819.75M free = 1228.25M"). */
export function parseSwapUsageOutput(output: string): { totalBytes?: number; usedBytes?: number } {
  const parse = (label: string): number | undefined => {
    const match = new RegExp(`${label}\\s*=\\s*([\\d.]+)([KMGT]?)`, 'i').exec(output)
    if (!match) return undefined
    const amount = Number(match[1])
    if (!Number.isFinite(amount)) return undefined
    const multiplier: Record<string, number> = { '': 1, K: 1024, M: 1024 ** 2, G: 1024 ** 3, T: 1024 ** 4 }
    return Math.round(amount * (multiplier[match[2].toUpperCase()] ?? 1))
  }
  return { totalBytes: parse('total'), usedBytes: parse('used') }
}

function readCommand(file: string, args: string[]): string | null {
  try {
    return execFileSync(file, args, {
      encoding: 'utf8',
      timeout: 2_500,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
  } catch {
    return null
  }
}

function clampAvailable(available: number, total: number): number {
  if (!Number.isFinite(available) || available < 0) return 0
  return Math.min(Math.max(0, Math.round(available)), Math.max(0, Math.round(total)))
}

/** Probe the current machine's available memory without launching any browser. */
export function probeSystemMemory(platform: NodeJS.Platform = process.platform): SystemMemorySnapshot {
  const totalBytes = Math.round(totalmem())
  let availableBytes = freemem()
  let source: MemorySource = 'os_freemem'
  let swapTotalBytes: number | undefined
  let swapUsedBytes: number | undefined

  if (platform === 'darwin') {
    const swap = readCommand('/usr/sbin/sysctl', ['-n', 'vm.swapusage'])
    if (swap) {
      const parsedSwap = parseSwapUsageOutput(swap)
      swapTotalBytes = parsedSwap.totalBytes
      swapUsedBytes = parsedSwap.usedBytes
    }
    const pressure = readCommand('/usr/bin/memory_pressure', ['-Q'])
    const fromPressure = pressure ? parseMemoryPressureOutput(pressure, totalBytes) : null
    if (fromPressure !== null) {
      availableBytes = fromPressure
      source = 'memory_pressure'
    } else {
      const vmStat = readCommand('/usr/bin/vm_stat', [])
      const parsedVm = vmStat ? parseVmStatOutput(vmStat) : null
      if (parsedVm) {
        availableBytes = vmStatAvailableBytes(parsedVm, totalBytes)
        source = 'vm_stat'
      }
    }
  } else if (platform === 'linux') {
    try {
      const parsed = parseProcMeminfoOutput(readFileSync('/proc/meminfo', 'utf8'))
      if (parsed?.availableBytes !== undefined) {
        availableBytes = parsed.availableBytes
        source = 'proc_meminfo'
        swapTotalBytes = parsed.swapTotalBytes
        swapUsedBytes = parsed.swapUsedBytes
      }
    } catch {
      // Fall back to os.freemem() when /proc/meminfo is unavailable (containers).
    }
  }

  availableBytes = clampAvailable(availableBytes, totalBytes)
  const availablePercent = totalBytes > 0 ? Math.round((availableBytes / totalBytes) * 1000) / 10 : 0
  return {
    platform,
    source,
    totalBytes,
    availableBytes,
    availablePercent,
    ...(swapTotalBytes !== undefined ? { swapTotalBytes } : {}),
    ...(swapUsedBytes !== undefined ? { swapUsedBytes } : {}),
  }
}

let cachedSnapshot: { snapshot: SystemMemorySnapshot; sampledAt: number } | null = null

/** Sample memory with optional short-lived cache (used per-test to avoid spawning a probe every test). */
export function getSystemMemorySnapshot(options: { maxAgeMs?: number; platform?: NodeJS.Platform } = {}): SystemMemorySnapshot {
  const now = Date.now()
  const maxAgeMs = options.maxAgeMs ?? 0
  if (
    options.platform === undefined &&
    maxAgeMs > 0 &&
    cachedSnapshot &&
    now - cachedSnapshot.sampledAt < maxAgeMs
  ) {
    return cachedSnapshot.snapshot
  }
  const snapshot = probeSystemMemory(options.platform)
  if (options.platform === undefined) cachedSnapshot = { snapshot, sampledAt: now }
  return snapshot
}

/** Minimum available bytes threshold, overrideable via TEST_MIN_AVAILABLE_MEMORY_MIB. */
export function getMinAvailableMemoryBytes(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env[MIN_AVAILABLE_MEMORY_ENV]
  if (typeof raw === 'string' && raw.trim() !== '') {
    const parsed = Number(raw)
    if (Number.isFinite(parsed) && parsed >= 0) return Math.floor(parsed * 1024 * 1024)
  }
  return DEFAULT_MIN_AVAILABLE_MEMORY_MIB * 1024 * 1024
}

function gib(bytes: number): string {
  return `${(bytes / 1024 ** 3).toFixed(2)} GiB`
}

function mib(bytes: number): string {
  return `${Math.round(bytes / 1024 ** 2)} MiB`
}

/** Human-readable snapshot for preflight logs and failure messages. */
export function formatMemorySnapshot(snapshot: SystemMemorySnapshot): string {
  const swap =
    snapshot.swapTotalBytes !== undefined
      ? ` · swap ${gib(snapshot.swapUsedBytes ?? 0)}/${gib(snapshot.swapTotalBytes)}`
      : ''
  return `available ${gib(snapshot.availableBytes)} / ${gib(snapshot.totalBytes)} (${snapshot.availablePercent}%) via ${snapshot.source}${swap}`
}

/** Return a clear precondition reason when available memory is below the minimum, else null. */
export function memoryPreconditionReason(
  snapshot: SystemMemorySnapshot,
  minimumBytes: number = getMinAvailableMemoryBytes(),
): string | null {
  if (minimumBytes <= 0 || snapshot.availableBytes >= minimumBytes) return null
  return (
    `Insufficient available system memory: ${gib(snapshot.availableBytes)} of ${gib(snapshot.totalBytes)} ` +
    `(${snapshot.availablePercent}%) via ${snapshot.source}; minimum ${mib(minimumBytes)}. ` +
    `Close memory-heavy apps or set ${MIN_AVAILABLE_MEMORY_ENV} to override. ` +
    'This is an environment precondition, not a product regression.'
  )
}

/** Runtime convenience used by long/perf specs and preflight helpers. */
export function getMemoryPreconditionReason(
  options: { env?: NodeJS.ProcessEnv; maxAgeMs?: number; snapshot?: SystemMemorySnapshot } = {},
): string | null {
  const snapshot = options.snapshot ?? getSystemMemorySnapshot({ maxAgeMs: options.maxAgeMs ?? 5_000 })
  return memoryPreconditionReason(snapshot, getMinAvailableMemoryBytes(options.env))
}

/** Assert enough available memory or throw a clear precondition error. */
export function assertSystemMemoryAvailable(
  options: { env?: NodeJS.ProcessEnv; snapshot?: SystemMemorySnapshot } = {},
): SystemMemorySnapshot {
  const snapshot = options.snapshot ?? getSystemMemorySnapshot()
  const reason = memoryPreconditionReason(snapshot, getMinAvailableMemoryBytes(options.env))
  if (reason) throw new Error(`Memory precondition failed: ${reason}`)
  return snapshot
}
