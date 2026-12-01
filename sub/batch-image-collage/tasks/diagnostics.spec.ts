import { describe, expect, it } from 'vitest'

import type { ProgressSnapshot } from './progress'
import { LogBuffer, buildDiagnosticReport, createLogEntry, redact, redactValue } from './diagnostics'

describe('redact', () => {
  it('removes absolute paths on both platforms', () => {
    expect(redact('failed to read /Users/alice/Photos/trip/img1.png')).not.toContain('/Users/alice')
    expect(redact('failed to read C:\\Users\\alice\\Pictures\\a.jpg')).not.toContain('alice')
  })

  it('removes file names with image extensions', () => {
    const output = redact('could not decode holiday-photo-2024.webp')
    expect(output).not.toContain('holiday-photo-2024')
    expect(output).toContain('[file]')
  })

  it('removes embedded data URLs', () => {
    const output = redact('src=data:image/png;base64,AAAAAAAAAAAAAAAAAAAAAAAAAAAA')
    expect(output).toContain('[data-url]')
    expect(output).not.toContain('base64')
  })

  it('keeps technical detail that is safe to share', () => {
    const message = 'COL-2002 output 8192x8192 exceeds 4096'
    expect(redact(message)).toBe(message)
  })

  it('redacts nested values without mutating the input', () => {
    const input = { path: '/tmp/a/b.png', counts: [1, 2], nested: { file: 'x.svg' } }
    const snapshot = JSON.parse(JSON.stringify(input))
    const output = redactValue(input) as Record<string, unknown>
    expect(JSON.stringify(output)).not.toContain('/tmp/a/b.png')
    expect(input).toEqual(snapshot)
  })
})

describe('createLogEntry', () => {
  it('attaches the category for a known code', () => {
    const entry = createLogEntry({
      stage: 'rendering',
      message: 'canvas allocation failed',
      code: 'COL-2003',
      now: 42,
    })
    expect(entry.category).toBe('resource')
    expect(entry.level).toBe('info')
    expect(entry.at).toBe(42)
  })

  it('redacts the message and the data payload', () => {
    const entry = createLogEntry({
      stage: 'preparing',
      message: 'decode failed for /Users/bob/Desktop/a.png',
      data: { file: 'a.png', path: '/Users/bob/Desktop/a.png', count: 3 },
    })
    expect(entry.message).not.toContain('/Users/bob')
    expect(JSON.stringify(entry.data)).not.toContain('/Users/bob')
    expect(entry.data?.count).toBe(3)
  })
})

describe('LogBuffer', () => {
  it('keeps only the newest entries', () => {
    const buffer = new LogBuffer(3)
    for (let index = 0; index < 5; index += 1) {
      buffer.push(createLogEntry({ stage: 'rendering', message: `entry ${index}`, now: index }))
    }
    expect(buffer.size).toBe(3)
    expect(buffer.all().map((entry) => entry.message)).toEqual(['entry 2', 'entry 3', 'entry 4'])
  })

  it('returns the requested tail', () => {
    const buffer = new LogBuffer(10)
    for (let index = 0; index < 6; index += 1) {
      buffer.push(createLogEntry({ stage: 'rendering', message: `entry ${index}` }))
    }
    expect(buffer.tail(2).map((entry) => entry.message)).toEqual(['entry 4', 'entry 5'])
    expect(buffer.tail(99)).toHaveLength(6)
  })

  it('rejects a non-positive capacity', () => {
    expect(() => new LogBuffer(0)).toThrow(/capacity/)
  })
})

describe('buildDiagnosticReport', () => {
  const progress: ProgressSnapshot = {
    stage: 'rendering',
    current: 12,
    total: 50,
    percent: 24,
    elapsedMs: 18_200,
    eta: { kind: 'estimate', remainingMs: 54_000 },
    queuePosition: 0,
    summary: '[rendering] 12/50 24% elapsed 18s',
  }

  it('carries the code, category, stage and progress', () => {
    const report = buildDiagnosticReport({
      taskId: 'job-1',
      code: 'COL-2006',
      stage: 'rendering',
      progress,
      logs: [createLogEntry({ stage: 'rendering', message: 'worker crashed', code: 'COL-2006' })],
      browser: 'Chrome 141',
      now: 1000,
    })

    expect(report.taskId).toBe('job-1')
    expect(report.code).toBe('COL-2006')
    expect(report.category).toBe('resource')
    expect(report.progress).toEqual({ stage: 'rendering', percent: 24, elapsedMs: 18_200, etaMs: 54_000 })
    expect(report.text).toContain('COL-2006')
    expect(report.text).toContain('resource')
    expect(report.text).toContain('rendering')
  })

  it('includes at most the last twenty log lines', () => {
    const logs = Array.from({ length: 30 }, (_, index) =>
      createLogEntry({ stage: 'encoding', message: `line ${index}` }),
    )
    const report = buildDiagnosticReport({ taskId: 'job-2', code: 'COL-9001', stage: 'encoding', logs })
    expect(report.recentLogs).toHaveLength(20)
    expect(report.text).toContain('line 29')
    expect(report.text).not.toContain('line 9')
  })

  it('never leaks paths or file names in the copyable text', () => {
    const report = buildDiagnosticReport({
      taskId: 'job-3',
      code: 'COL-1002',
      stage: 'preparing',
      logs: [
        createLogEntry({
          stage: 'preparing',
          message: 'decode failed /Users/carol/secret/rare-photo.png',
          code: 'COL-1002',
        }),
      ],
      extra: { source: '/Users/carol/secret/rare-photo.png' },
      browser: 'Firefox/128 on macOS',
    })

    expect(report.text).not.toContain('/Users/carol')
    expect(report.text).not.toContain('rare-photo')
    expect(report.text).toContain('[path]')
  })

  it('renders unknown ETA as unknown rather than a fake number', () => {
    const report = buildDiagnosticReport({
      taskId: 'job-4',
      code: 'COL-2005',
      stage: 'rendering',
      progress: { ...progress, percent: null, eta: { kind: 'unknown' } },
      logs: [],
    })
    expect(report.progress?.etaMs).toBeNull()
    expect(report.text).toContain('eta unknown')
  })

  it('works without progress, browser or logs', () => {
    const report = buildDiagnosticReport({ taskId: 'job-5', code: 'COL-9001', stage: 'draft', logs: [] })
    expect(report.progress).toBeUndefined()
    expect(report.browser).toBeUndefined()
    expect(report.recentLogs).toEqual([])
    expect(report.text).toContain('job-5')
  })
})
