import { describe, expect, it } from 'vitest'

import { ErrorCollector, buildObservabilityReport, redactSource, redactText } from './observability'

describe('redaction', () => {
  it('removes absolute paths from both platforms', () => {
    expect(redactText('failed to read /Users/ann/Photos/holiday.png')).toBe('failed to read <path>')
    expect(redactText('open C:\\Users\\ann\\Pictures\\a.jpg failed')).toBe('open <path> failed')
    expect(redactText('/Volumes/Photos/2024/x.webp is corrupt')).toBe('<path> is corrupt')
  })

  it('removes bare image file names', () => {
    expect(redactText('could not decode "beach photo.JPG"')).toBe('could not decode "<file>"')
    expect(redactText('unsupported: holiday.heic')).toBe('unsupported: <file>')
  })

  it('keeps blob URLs opaque', () => {
    expect(redactText('img src blob:https://memejpg.com/1234-abcd')).toBe('img src blob:<id>')
  })

  it('reduces a URL to its origin', () => {
    expect(redactSource('https://memejpg.com/tools/batch-image-collage?token=secret')).toBe('https://memejpg.com')
    expect(redactSource(undefined)).toBeUndefined()
  })
})

describe('error collector', () => {
  it('stores redacted entries and caps the buffer', () => {
    let clock = 1000
    const collector = new ErrorCollector({ max: 3, now: () => (clock += 1) })
    for (let index = 0; index < 5; index += 1) collector.record('error', `/home/ann/p${index}.png boom`)

    const list = collector.list()
    expect(list).toHaveLength(3)
    expect(list.at(-1)?.message).toBe('<path> boom')
    expect(list.at(-1)?.kind).toBe('error')
  })

  it('keeps the stack but redacts it too', () => {
    const collector = new ErrorCollector()
    const entry = collector.record('unhandledrejection', 'boom', 'https://memejpg.com/x?y=1', 'at /Users/ann/app.js:1:2')
    expect(entry.source).toBe('https://memejpg.com')
    expect(entry.stack).toBe('at <path>')
  })

  it('returns copies so callers cannot mutate stored entries', () => {
    const collector = new ErrorCollector()
    collector.record('error', 'boom')
    collector.list()[0].message = 'tampered'
    expect(collector.list()[0].message).toBe('boom')
  })

  it('clears on demand', () => {
    const collector = new ErrorCollector()
    collector.record('error', 'boom')
    collector.clear()
    expect(collector.size()).toBe(0)
  })
})

describe('report', () => {
  it('serialises without leaking paths or file names', () => {
    const collector = new ErrorCollector()
    collector.record('error', 'decode failed for /Users/ann/secret.png')

    const report = buildObservabilityReport({
      build: 'abc123',
      device: { tier: 'low', deviceMemory: 2, hardwareConcurrency: 2 },
      userAgent: 'test-agent',
      task: { jobId: 'job-1', status: 'failed', code: 'COL-3001' },
      logs: [{ at: 1, level: 'error', stage: 'rendering', message: 'open /home/ann/a.webp failed' }],
      errors: collector.list(),
    })

    const json = JSON.stringify(report)
    expect(json).not.toContain('/Users/ann')
    expect(json).not.toContain('/home/ann')
    expect(json).not.toContain('secret.png')
    expect(json).toContain('<path>')
    expect(json).toContain('COL-3001')
  })

  it('keeps the schema version so reports can be parsed later', () => {
    const report = buildObservabilityReport({})
    expect(report.schema).toBe(1)
    expect(typeof report.generatedAt).toBe('string')
    expect(report.errors).toEqual([])
  })
})
