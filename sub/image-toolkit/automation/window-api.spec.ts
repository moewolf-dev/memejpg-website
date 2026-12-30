import { describe, expect, it, vi } from 'vitest'

import { ToolkitError } from '../core/errors'
import { createToolkitApi, type ToolkitAutomationHost, type ToolkitJobSnapshot } from './window-api'

function fakeHost(overrides: Partial<ToolkitAutomationHost> = {}): ToolkitAutomationHost {
  let snapshot: ToolkitJobSnapshot | undefined
  return {
    tool: 'exif-cleaner',
    prefix: 'EXIF',
    getCapabilities: () => ({ apiVersion: '1.0', tool: 'exif-cleaner', can: { process: true } }),
    getConfig: () => ({ mode: 'all', fixOrientation: true, keepColorProfile: true }),
    applyConfig: (input) => ({ config: { ...(input as Record<string, unknown>) }, warnings: [] }),
    listFiles: () => [],
    inspect: () => [{ id: 'a', metadata: null }],
    getJob: (id) => (id === undefined || id === snapshot?.jobId ? snapshot : undefined),
    startJob: async () => {
      snapshot = {
        jobId: 'job-1',
        status: 'running',
        total: 1,
        completed: 0,
        failed: 0,
        percent: 0,
        error: null,
        results: [],
        failures: [],
      }
      return { jobId: 'job-1' }
    },
    cancelJob: () => true,
    lastError: () => null,
    ...overrides,
  }
}

describe('image toolkit page API', () => {
  it('reports capabilities, config, files and schema', () => {
    const api = createToolkitApi(fakeHost())
    const caps = api.capabilities()
    expect(caps).toMatchObject({ ok: true, value: { tool: 'exif-cleaner' } })
    expect(api.getConfig()).toEqual({ ok: true, value: { mode: 'all', fixOrientation: true, keepColorProfile: true } })
    expect(api.listFiles()).toEqual({ ok: true, value: [] })
    expect(api.inspect()).toEqual({ ok: true, value: [{ id: 'a', metadata: null }] })
    const schema = api.schema()
    expect(schema.ok).toBe(true)
    if (schema.ok) {
      expect(schema.value.methods.map((method) => method.name)).toEqual([
        'capabilities',
        'getConfig',
        'configure',
        'listFiles',
        'inspect',
        'process',
        'getJob',
        'cancel',
        'getLastError',
        'schema',
      ])
      expect(schema.value.methods.map((method) => method.summary)).toEqual([
        'List input formats, limits, current files and whether this tool can process now.',
        'Read a copy of the current tool configuration.',
        'Partially update configuration. Invalid values are ignored or clamped and warnings are returned.',
        'List files already authorised by the user. Local paths are never exposed.',
        'Return parsed metadata for the selected files (no paths, no image bytes).',
        'Start processing the selected and authorised files with the current config or a config patch.',
        'Read status, progress, failures and result metadata for a process job.',
        'Request cancellation of a running job at the next safe boundary.',
        'Return the most recent stable error code and message, if any.',
        'Return this machine-readable method contract.',
      ])
    }
  })

  it('rejects bad payloads without throwing', async () => {
    const api = createToolkitApi(fakeHost())
    expect(api.configure('bad')).toMatchObject({ ok: false, error: { code: 'EXIF-1001' } })
    expect(api.getJob({})).toMatchObject({ ok: false, error: { code: 'EXIF-1001' } })
    expect(api.cancel(null)).toMatchObject({ ok: false, error: { code: 'EXIF-1001' } })
    expect(await api.process(42)).toMatchObject({ ok: false, error: { code: 'EXIF-1001' } })
    expect(await api.process({ config: 'bad' })).toMatchObject({ ok: false, error: { code: 'EXIF-1001' } })
    expect(await api.process()).toMatchObject({ ok: false, error: { code: 'EXIF-1006' } })
  })

  it('requires the configured minimum number of files', async () => {
    const host = fakeHost({ tool: 'image-diff', minFiles: 2, listFiles: () => [{ id: 'a', name: 'a.png' }] })
    const api = createToolkitApi(host)
    expect(await api.process()).toMatchObject({ ok: false, error: { code: 'EXIF-1006' } })
    host.listFiles = () => [{ id: 'a' }, { id: 'b' }]
    expect(await api.process()).toMatchObject({ ok: true, value: { jobId: 'job-1' } })
  })

  it('runs a job, exposes snapshots, and refuses a concurrent job', async () => {
    const host = fakeHost({ listFiles: () => [{ id: 'a', name: 'a.jpg', size: 1, type: 'image/jpeg' }] })
    const api = createToolkitApi(host)
    const started = await api.process()
    expect(started).toEqual({ ok: true, value: { jobId: 'job-1' } })
    expect(api.getJob({ jobId: 'job-1' })).toMatchObject({ ok: true, value: { status: 'running' } })
    expect(api.getJob({ jobId: 'unknown' })).toMatchObject({ ok: false, error: { code: 'EXIF-1001' } })
    expect(await api.process()).toMatchObject({ ok: false, error: { code: 'EXIF-429' } })
    expect(api.cancel({ jobId: 'job-1' })).toEqual({ ok: true, value: { cancelled: true } })
  })

  it('maps thrown toolkit errors to the prefixed API code', async () => {
    const api = createToolkitApi(
      fakeHost({
        listFiles: () => [{ id: 'a' }],
        startJob: async () => {
          throw new ToolkitError('TRIM-1004', 'too large')
        },
      }),
    )
    expect(await api.process()).toEqual({
      ok: false,
      error: { code: 'EXIF-1004', category: 'image-toolkit', message: 'too large' },
    })
  })

  it('hands out copies so callers cannot mutate API state', async () => {
    const sharedError = { code: 'EXIF-1003', message: 'bad file' }
    const api = createToolkitApi(
      fakeHost({
        listFiles: () => [{ id: 'a' }],
        lastError: () => sharedError,
      }),
    )
    const error = api.getLastError()
    expect(error.ok).toBe(true)
    if (!error.ok || !error.value.error) return
    error.value.error.code = 'HACKED'
    expect(api.getLastError()).toMatchObject({ ok: true, value: { error: { code: 'EXIF-1003' } } })

    await api.process()
    const first = api.getJob({ jobId: 'job-1' })
    expect(first.ok).toBe(true)
    if (!first.ok) return
    first.value.results.push({ name: 'invented.png' })
    first.value.status = 'failed'
    expect(api.getJob({ jobId: 'job-1' })).toMatchObject({ ok: true, value: { status: 'running', results: [] } })

    const schema = api.schema()
    expect(schema.ok).toBe(true)
    if (!schema.ok) return
    schema.value.methods[0].name = 'HACKED'
    schema.value.methods.length = 0
    const second = api.schema()
    expect(second.ok).toBe(true)
    if (second.ok) {
      expect(second.value.methods.length).toBeGreaterThan(0)
      expect(second.value.methods[0].name).toBe('capabilities')
    }
  })


  it('preserves exact legacy API error codes and messages for validation, startJob and getLastError', async () => {
    const validation = createToolkitApi(fakeHost({ listFiles: () => [] }))
    expect(validation.configure('bad')).toEqual({
      ok: false,
      error: { code: 'EXIF-1001', category: 'image-toolkit', message: 'configure expects an object' },
    })
    expect(await validation.process(42)).toEqual({
      ok: false,
      error: { code: 'EXIF-1001', category: 'image-toolkit', message: 'process expects an object or no argument' },
    })
    expect(await validation.process({ config: 'bad' })).toEqual({
      ok: false,
      error: { code: 'EXIF-1001', category: 'image-toolkit', message: 'process.config must be an object' },
    })
    expect(await validation.process()).toEqual({
      ok: false,
      error: { code: 'EXIF-1006', category: 'image-toolkit', message: 'no files selected: the user must pick files first' },
    })
    expect(validation.getJob({ jobId: 'unknown' })).toEqual({
      ok: false,
      error: { code: 'EXIF-1001', category: 'image-toolkit', message: 'unknown job: unknown' },
    })
    expect(validation.cancel({ jobId: 'unknown' })).toEqual({
      ok: false,
      error: { code: 'EXIF-1001', category: 'image-toolkit', message: 'unknown job: unknown' },
    })

    const hostError = createToolkitApi(
      fakeHost({
        listFiles: () => [{ id: 'a.png', name: 'a.png' }],
        startJob: async () => {
          throw new ToolkitError('TRIM-1006', 'no files selected')
        },
        lastError: () => ({ code: 'EXIF-1004', message: 'a.png is larger than 64 MB' }),
      }),
    )
    expect(await hostError.process()).toEqual({
      ok: false,
      error: { code: 'EXIF-1006', category: 'image-toolkit', message: 'no files selected' },
    })
    expect(hostError.getLastError()).toEqual({
      ok: true,
      value: { error: { code: 'EXIF-1004', message: 'a.png is larger than 64 MB' } },
    })
    const copy = hostError.getLastError()
    if (copy.ok && copy.value.error) copy.value.error.message = 'MUTATED'
    expect(hostError.getLastError()).toEqual({
      ok: true,
      value: { error: { code: 'EXIF-1004', message: 'a.png is larger than 64 MB' } },
    })
  })
  it('reports a missing inspect method and never throws', () => {
    const api = createToolkitApi(fakeHost({ tool: 'trim-image-borders', prefix: 'TRIM', inspect: undefined }))
    expect(api.inspect()).toMatchObject({ ok: false, error: { code: 'TRIM-1001' } })
    const spy = vi.fn(() => {
      throw new Error('boom')
    })
    const broken = createToolkitApi(fakeHost({ getCapabilities: spy }))
    expect(broken.capabilities()).toEqual({
      ok: false,
      error: { code: 'EXIF-9001', category: 'image-toolkit', message: 'boom' },
    })
  })
})
