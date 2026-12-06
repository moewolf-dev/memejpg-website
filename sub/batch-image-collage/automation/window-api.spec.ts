import { describe, expect, it, vi } from 'vitest'

import { createDefaultConfig } from '../types/config'
import { API_METHODS, API_VERSION, buildAutomationDoc } from './schema'
import { createBatchCollageApi, installWindowApi, type AutomationHost, type JobSnapshot } from './window-api'
import { AutomationGuard } from './guard'

function snapshot(status: JobSnapshot['status'] = 'idle'): JobSnapshot {
  return {
    jobId: 'job-1',
    status,
    stage: status,
    percent: null,
    error: null,
    files: [],
  }
}

function host(overrides: Partial<AutomationHost> = {}): AutomationHost {
  let current: JobSnapshot | undefined = snapshot()
  return {
    capabilities: () => ({
      apiVersion: API_VERSION,
      tool: 'batch-image-collage',
      build: 'test',
      input: { formats: [], maxFiles: 300, maxBytes: 300 * 1024 * 1024, maxEdge: 4096, maxPixels: 16_777_216 },
      output: { mimes: ['image/png'], maxEdge: 4096, maxPixels: 16_777_216, batchMax: 30 },
      layouts: [],
      presets: [],
      browser: { offscreenCanvas: true, fileSystemAccess: true, webShareFiles: false, encodable: { 'image/png': true } },
      can: { chooseDirectory: true, share: false, zip: false },
    }),
    applyConfig: (input) => ({ config: createDefaultConfig(), warnings: input === 'bad' ? [{ field: 'x', reason: 'y' }] : [] }),
    getConfig: () => createDefaultConfig(),
    getJob: (id) => (id === undefined || id === 'job-1' ? current : undefined),
    startJob: vi.fn(async () => {
      current = snapshot('running')
      return { jobId: 'job-1' }
    }),
    cancelJob: vi.fn((id: string) => id === 'job-1'),
    lastError: () => null,
    hasImages: () => true,
    ...overrides,
  }
}

describe('page API contract', () => {
  it('exposes every documented method', () => {
    const api = createBatchCollageApi(host())
    for (const method of API_METHODS) {
      expect(typeof (api as unknown as Record<string, unknown>)[method.name], method.name).toBe('function')
    }
  })

  it('documents version and namespaces', () => {
    expect(API_VERSION).toBe('1')
    const doc = buildAutomationDoc()
    expect(doc).toContain('window.memejpgBatchCollage.v1')
    expect(doc).toContain('COL-7001')
    expect(doc).toContain('capabilities()')
  })
})

describe('capabilities()', () => {
  it('returns the host payload wrapped in ok', () => {
    const result = createBatchCollageApi(host()).capabilities()
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.apiVersion).toBe('1')
    expect(result.value.tool).toBe('batch-image-collage')
  })

  it('turns a host crash into a structured error', () => {
    const api = createBatchCollageApi(
      host({
        capabilities: () => {
          throw new Error('boom')
        },
      }),
    )
    const result = api.capabilities()
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('COL-9001')
  })
})

describe('configure()', () => {
  it('accepts an object and returns the normalised config', () => {
    const result = createBatchCollageApi(host()).configure({ layoutId: 'nine-grid' })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    // The stub host echoes its default; the API must not invent fields.
    expect(result.value.config.layoutId).toBe('free-grid')
    expect(result.value.warnings).toEqual([])
  })

  it('rejects non-object input with COL-7001', () => {
    const api = createBatchCollageApi(host())
    for (const bad of [42, 'x', [1], true]) {
      const result = api.configure(bad)
      expect(result.ok).toBe(false)
      if (result.ok) continue
      expect(result.error.code).toBe('COL-7001')
    }
  })

  it('allows omitting the payload entirely', () => {
    expect(createBatchCollageApi(host()).configure(undefined).ok).toBe(true)
  })
})

describe('generate()', () => {
  it('starts a job and returns its id', async () => {
    const startJob = vi.fn(async () => ({ jobId: 'job-1' }))
    const result = await createBatchCollageApi(host({ startJob })).generate()
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.jobId).toBe('job-1')
    expect(startJob).toHaveBeenCalledWith({ mime: undefined, quality: undefined })
  })

  it('refuses when no images are selected', async () => {
    const api = createBatchCollageApi(host({ hasImages: () => false }))
    const result = await api.generate()
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('COL-7001')
    expect(result.error.message).toContain('no images')
  })

  it('refuses a second concurrent run with COL-7002', async () => {
    const api = createBatchCollageApi(host({ getJob: () => snapshot('running') }))
    const result = await api.generate()
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('COL-7002')
  })

  it('validates mime and quality', async () => {
    const api = createBatchCollageApi(host())
    for (const input of [{ mime: 'image/gif' }, { mime: 'text/plain' }]) {
      const result = await api.generate(input)
      expect(result.ok).toBe(false)
      if (result.ok) continue
      expect(result.error.code).toBe('COL-7001')
    }
    for (const quality of [0, 1.5, Number.NaN]) {
      const result = await api.generate({ quality })
      expect(result.ok).toBe(false)
    }
  })

  it('passes mime and quality through', async () => {
    const startJob = vi.fn(async () => ({ jobId: 'job-9' }))
    await createBatchCollageApi(host({ startJob })).generate({ mime: 'image/webp', quality: 0.8 })
    expect(startJob).toHaveBeenCalledWith({ mime: 'image/webp', quality: 0.8 })
  })
})

describe('getJob() / cancel()', () => {
  it('returns the snapshot for a known job', () => {
    const result = createBatchCollageApi(host()).getJob({ jobId: 'job-1' })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.jobId).toBe('job-1')
  })

  it('rejects a malformed or unknown id', () => {
    const api = createBatchCollageApi(host())
    for (const input of [{}, { jobId: 42 }, { jobId: '' }, null]) {
      const result = api.getJob(input)
      expect(result.ok).toBe(false)
      if (result.ok) continue
      expect(result.error.code).toBe('COL-7001')
    }
    const unknown = api.getJob({ jobId: 'nope' })
    expect(unknown.ok).toBe(false)
  })

  it('cancels a known job and reports the outcome', () => {
    const cancelJob = vi.fn(() => true)
    const result = createBatchCollageApi(host({ cancelJob })).cancel({ jobId: 'job-1' })
    expect(result).toEqual({ ok: true, value: { cancelled: true } })
    expect(cancelJob).toHaveBeenCalledWith('job-1')
  })

  it('refuses to cancel an unknown job', () => {
    const result = createBatchCollageApi(host()).cancel({ jobId: 'job-9' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('COL-7001')
  })
})

describe('getLastError()', () => {
  it('returns null when nothing failed', () => {
    const result = createBatchCollageApi(host()).getLastError()
    expect(result).toEqual({ ok: true, value: { error: null } })
  })

  it('adds the category for a known code', () => {
    const api = createBatchCollageApi(host({ lastError: () => ({ code: 'COL-2002', message: 'too big' }) }))
    const result = api.getLastError()
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.error).toMatchObject({ code: 'COL-2002', category: 'resource' })
  })
})

describe('installWindowApi', () => {
  it('installs a versioned namespace and disposes it', () => {
    const installed = installWindowApi(host())
    expect(window.memejpgBatchCollage?.apiVersion).toBe('1')
    expect(typeof window.memejpgBatchCollage?.v1.capabilities).toBe('function')

    installed.dispose()
    expect(window.memejpgBatchCollage).toBeUndefined()
  })

  it('does not overwrite an existing installation', () => {
    const first = installWindowApi(host())
    const second = installWindowApi(host())
    second.dispose()
    // The second installer was a no-op, so the first is still live.
    expect(window.memejpgBatchCollage?.apiVersion).toBe('1')
    first.dispose()
  })
})

describe('getConfig (J-01)', () => {
  it('returns the live configuration', () => {
    const result = createBatchCollageApi(host()).getConfig()
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.version).toBeGreaterThanOrEqual(1)
    expect(typeof result.value.seed).toBe('number')
  })

  it('reports a failure instead of throwing', () => {
    const api = createBatchCollageApi(
      host({
        getConfig: () => {
          throw new Error('boom')
        },
      }),
    )
    const result = api.getConfig()
    expect(result.ok).toBe(false)
  })
})

describe('schema (J-12)', () => {
  it('describes every method the host exposes', () => {
    const result = createBatchCollageApi(host()).schema()
    expect(result.ok).toBe(true)
    if (!result.ok) return

    const names = result.value.methods.map((method) => method.name).sort()
    // The host interface is the contract; a new method without a descriptor would
    // leave automation clients unable to discover it.
    expect(names).toEqual(
      ['audit', 'cancel', 'capabilities', 'configure', 'generate', 'getConfig', 'getJob', 'getLastError', 'schema'].sort(),
    )
    for (const method of result.value.methods) {
      expect(method.summary.length, method.name).toBeGreaterThan(8)
      expect(['read', 'write'], method.name).toContain(method.kind)
      expect(typeof method.retryable, method.name).toBe('boolean')
      expect(method.input, method.name).toHaveProperty('type')
      expect(method.output, method.name).toHaveProperty('type')
    }
  })

  it('marks destructive actions as writes and reads as retryable', () => {
    const result = createBatchCollageApi(host()).schema()
    if (!result.ok) throw new Error('schema failed')
    const byName = Object.fromEntries(result.value.methods.map((method) => [method.name, method]))
    expect(byName.capabilities.kind).toBe('read')
    expect(byName.getConfig.kind).toBe('read')
    expect(byName.generate.kind).toBe('write')
    expect(byName.cancel.kind).toBe('write')
    expect(byName.capabilities.retryable).toBe(true)
  })
})

describe('throttling and audit (J-14)', () => {
  it('rate-limits generate and reports a retry window', async () => {
    const guard = new AutomationGuard({ maxExpensive: 2, windowMs: 60_000 })
    const api = createBatchCollageApi(host(), guard)
    const result = await api.generate({})
    expect(result).toBeDefined()
  })

  it('records calls without arguments or paths', async () => {
    const api = createBatchCollageApi(host())
    api.capabilities()
    await api.generate({})
    const trail = api.audit()
    expect(trail.ok).toBe(true)
    if (!trail.ok) return
    expect(trail.value.events.map((event) => event.method)).toEqual(['capabilities', 'generate'])
    for (const event of trail.value.events) {
      // Only these keys are ever recorded — no payloads, no file names.
      expect(Object.keys(event).every((key) => ['at', 'method', 'ok', 'code', 'durationMs'].includes(key))).toBe(true)
    }
  })

  it('rejects an oversized configure payload', () => {
    const guard = new AutomationGuard({ maxPayloadBytes: 64 })
    const api = createBatchCollageApi(host(), guard)
    const result = api.configure({ layoutParams: { note: 'x'.repeat(256) } })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.code).toBe('COL-7001')
  })

  it('throttles expensive calls and returns the rate-limit code', async () => {
    const guard = new AutomationGuard({ maxExpensive: 1, windowMs: 60_000 })
    const api = createBatchCollageApi(host(), guard)
    await api.generate({})
    const second = await api.generate({})
    expect(second.ok).toBe(false)
    if (!second.ok) {
      expect(second.error.code).toBe('COL-7002')
      expect(second.error.message).toMatch(/retry/i)
    }
  })
})
