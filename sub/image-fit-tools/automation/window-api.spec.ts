import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { FitConfig, JobSnapshot } from '../core/types'
import { createDefaultConfig } from '../core/config'
import {
  buildFitCapabilities,
  createImageFitApi,
  type ImageFitAutomationHost,
} from './window-api'

function fakeHost(overrides: Partial<ImageFitAutomationHost> = {}): ImageFitAutomationHost {
  let config: FitConfig = createDefaultConfig('document')
  let snapshot: JobSnapshot | undefined
  const fail: { code: string; message: string } | null = null
  return {
    kind: 'document',
    listFiles: () => [],
    getConfig: () => ({ ...config }),
    applyConfig: (input) => {
      const patch = input as Partial<FitConfig>
      config = { ...config, ...patch, version: 1 }
      return { config: { ...config }, warnings: [] }
    },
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
      }
      return { jobId: 'job-1' }
    },
    cancelJob: () => true,
    lastError: () => fail,
    ...overrides,
  }
}

describe('image-fit page API', () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(
      (mime) => `data:${mime ?? 'image/png'};base64,AA==`,
    )
  })

  it('reports capabilities and presets', () => {
    const api = createImageFitApi(fakeHost())
    const result = api.capabilities()
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.tool).toBe('document')
    expect(result.value.presets.length).toBeGreaterThan(10)
    expect(result.value.can.process).toBe(false)
    expect(result.value.output.maxEdge).toBe(4096)
  })

  it('configures a preset and returns the resulting config', () => {
    const api = createImageFitApi(fakeHost())
    const result = api.configure({ presetId: 'passport-us' })
    expect(result).toMatchObject({ ok: true, value: { config: { presetId: 'passport-us' } } })
  })

  it('never throws for non-object inputs', () => {
    const api = createImageFitApi(fakeHost())
    expect(api.configure('bad')).toMatchObject({ ok: false, error: { code: 'FIT-1001' } })
    expect(api.getJob({})).toMatchObject({ ok: false, error: { code: 'FIT-1001' } })
    expect(api.cancel(null)).toMatchObject({ ok: false, error: { code: 'FIT-1001' } })
  })

  it('rejects processing without files so automation cannot invent uploads', async () => {
    const api = createImageFitApi(fakeHost())
    const result = await api.process()
    expect(result).toMatchObject({ ok: false, error: { code: 'FIT-1006' } })
  })

  it('starts a job when files already exist and exposes its snapshot', async () => {
    const host = fakeHost({
      listFiles: () => [{ id: 'a', name: 'a.jpg', size: 123, type: 'image/jpeg' }],
    })
    const api = createImageFitApi(host)
    const started = await api.process()
    expect(started).toMatchObject({ ok: true, value: { jobId: 'job-1' } })
    expect(api.getJob({ jobId: 'job-1' })).toMatchObject({ ok: true, value: { status: 'running' } })
    expect(api.getJob({ jobId: 'unknown' })).toMatchObject({ ok: false, error: { code: 'FIT-1001' } })
  })

  it('refuses a second job while one is running', async () => {
    const host = fakeHost({
      listFiles: () => [{ id: 'a', name: 'a.jpg', size: 123, type: 'image/jpeg' }],
    })
    const api = createImageFitApi(host)
    await api.process()
    expect(await api.process()).toMatchObject({ ok: false, error: { code: 'FIT-429' } })
  })

  it('returns a schema and last error without throwing', () => {
    const api = createImageFitApi(fakeHost({ lastError: () => ({ code: 'FIT-1003', message: 'bad file' }) }))
    const schema = api.schema()
    expect(schema.ok).toBe(true)
    if (schema.ok) expect(schema.value.methods.map((method) => method.name)).toContain('process')
    expect(api.getLastError()).toMatchObject({ ok: true, value: { error: { code: 'FIT-1003' } } })
  })

  it('builds an avatar capability payload with square presets', () => {
    const caps = buildFitCapabilities('avatar', [])
    expect(caps.tool).toBe('avatar')
    expect(caps.browser.encodable).toEqual({ 'image/png': true, 'image/jpeg': true })
    expect(caps.presets.every((preset) => preset.width === preset.height)).toBe(true)
  })

  it('hands out copies so callers cannot mutate shared API state', () => {
    const sharedError = { code: 'FIT-1003', message: 'bad file' }
    const api = createImageFitApi(fakeHost({ lastError: () => sharedError }))

    const firstError = api.getLastError()
    expect(firstError.ok).toBe(true)
    if (!firstError.ok || !firstError.value.error) return
    firstError.value.error.code = 'HACKED'
    expect(api.getLastError()).toMatchObject({ ok: true, value: { error: { code: 'FIT-1003' } } })

    const firstSchema = api.schema()
    expect(firstSchema.ok).toBe(true)
    if (!firstSchema.ok) return
    const methods = firstSchema.value.methods as unknown as Array<{ name: string }>
    methods[0].name = 'HACKED'
    methods.length = 0
    const secondSchema = api.schema()
    expect(secondSchema.ok).toBe(true)
    if (secondSchema.ok) {
      expect(secondSchema.value.methods.length).toBeGreaterThan(0)
      expect(secondSchema.value.methods[0].name).toBe('capabilities')
    }
  })

  it('returns job snapshots that do not alias the host snapshot', async () => {
    const host = fakeHost({
      listFiles: () => [{ id: 'a', name: 'a.jpg', size: 123, type: 'image/jpeg' }],
    })
    const api = createImageFitApi(host)
    const started = await api.process()
    expect(started.ok).toBe(true)
    if (!started.ok) return

    const first = api.getJob({ jobId: started.value.jobId })
    expect(first.ok).toBe(true)
    if (!first.ok) return
    first.value.status = 'failed'
    first.value.results.push({
      name: 'invented.png',
      mime: 'image/png',
      width: 1,
      height: 1,
      bytes: 1,
    })

    expect(api.getJob({ jobId: started.value.jobId })).toMatchObject({
      ok: true,
      value: { status: 'running', results: [] },
    })
  })
})
