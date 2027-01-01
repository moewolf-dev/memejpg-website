import { describe, expect, it } from 'vitest'

import {
  DEFAULT_MIN_AVAILABLE_MEMORY_MIB,
  MIN_AVAILABLE_MEMORY_ENV,
  assertSystemMemoryAvailable,
  formatMemorySnapshot,
  getMinAvailableMemoryBytes,
  memoryPreconditionReason,
  parseMemoryPressureOutput,
  parseProcMeminfoOutput,
  parseSwapUsageOutput,
  parseVmStatOutput,
  vmStatAvailableBytes,
  type SystemMemorySnapshot,
} from '../e2e/helpers/system-memory'

const snapshot = (availableBytes: number, totalBytes = 32 * 1024 ** 3): SystemMemorySnapshot => ({
  platform: 'darwin',
  source: 'memory_pressure',
  totalBytes,
  availableBytes,
  availablePercent: Math.round((availableBytes / totalBytes) * 1000) / 10,
})

describe('system memory precondition helper', () => {
  it('parses macOS memory_pressure, vm_stat and swap output accurately', () => {
    expect(parseMemoryPressureOutput('The system has 34359738368 (2097152 pages with a page size of 16384).\nSystem-wide memory free percentage: 71%\n', 32 * 1024 ** 3)).toBe(Math.round(32 * 1024 ** 3 * 0.71))
    expect(parseMemoryPressureOutput('unrelated output', 100)).toBeNull()
    const vmStat = parseVmStatOutput([
      'Mach Virtual Memory Statistics: (page size of 16384 bytes)',
      'Pages free:                                     4836.',
      'Pages active:                                 724798.',
      'Pages inactive:                               724184.',
      'Pages speculative:                               208.',
      'Pages purgeable:                              120109.',
    ].join('\n'))
    expect(vmStat).toEqual({ pageSize: 16384, freePages: 4836, inactivePages: 724184, speculativePages: 208, purgeablePages: 120109 })
    expect(vmStat && vmStatAvailableBytes(vmStat, 32 * 1024 ** 3)).toBe((4836 + 724184 + 208 + 120109) * 16384)
    expect(parseVmStatOutput('no page size here')).toBeNull()
    expect(parseSwapUsageOutput('total = 2048.00M  used = 819.75M  free = 1228.25M')).toEqual({
      totalBytes: Math.round(2048 * 1024 ** 2),
      usedBytes: Math.round(819.75 * 1024 ** 2),
    })
  })

  it('parses Linux /proc/meminfo MemAvailable without trusting MemFree', () => {
    const parsed = parseProcMeminfoOutput([
      'MemTotal:       16384000 kB',
      'MemFree:          204800 kB',
      'MemAvailable:    8388608 kB',
      'SwapTotal:       2097152 kB',
      'SwapFree:        1048576 kB',
    ].join('\n'))
    expect(parsed).toEqual({
      totalBytes: 16384000 * 1024,
      availableBytes: 8388608 * 1024,
      swapTotalBytes: 2097152 * 1024,
      swapUsedBytes: 1048576 * 1024,
    })
    expect(parseProcMeminfoOutput('nothing useful')).toBeNull()
  })

  it('supports threshold override, precondition reasons and assertion failure', () => {
    expect(getMinAvailableMemoryBytes({})).toBe(DEFAULT_MIN_AVAILABLE_MEMORY_MIB * 1024 * 1024)
    expect(getMinAvailableMemoryBytes({ [MIN_AVAILABLE_MEMORY_ENV]: '2048' })).toBe(2048 * 1024 * 1024)
    expect(getMinAvailableMemoryBytes({ [MIN_AVAILABLE_MEMORY_ENV]: '0' })).toBe(0)
    expect(getMinAvailableMemoryBytes({ [MIN_AVAILABLE_MEMORY_ENV]: 'bad' })).toBe(DEFAULT_MIN_AVAILABLE_MEMORY_MIB * 1024 * 1024)
    expect(memoryPreconditionReason(snapshot(4 * 1024 ** 3), 1536 * 1024 ** 2)).toBeNull()
    const low = memoryPreconditionReason(snapshot(512 * 1024 ** 2), 1536 * 1024 ** 2)
    expect(low).toContain('Insufficient available system memory')
    expect(low).toContain('not a product regression')
    expect(low).toContain(MIN_AVAILABLE_MEMORY_ENV)
    expect(memoryPreconditionReason(snapshot(512 * 1024 ** 2), 0)).toBeNull()
    expect(() => assertSystemMemoryAvailable({ snapshot: snapshot(4 * 1024 ** 3) })).not.toThrow()
    expect(() => assertSystemMemoryAvailable({ snapshot: snapshot(512 * 1024 ** 2) })).toThrow(/Memory precondition failed/)
    expect(formatMemorySnapshot(snapshot(4 * 1024 ** 3))).toContain('available 4.00 GiB / 32.00 GiB')
  })
})
