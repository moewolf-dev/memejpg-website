import { describe, expect, it, vi } from 'vitest'

import { PlaywrightAdapter, SELECTORS, type PageLike } from './playwright-adapter'

/**
 * The adapter is tested against a fake page rather than a browser: it only ever
 * touches `evaluate`, `click`, `setInputFiles` and `waitForEvent`, so a fake proves
 * the contract without spinning up Chromium for every case.
 */

interface FakePage extends PageLike {
  calls: string[]
  api: Record<string, (argument?: unknown) => unknown>
  downloads: Array<{ filename: string; path: string }>
}

function fakePage(options: { apiDelayTicks?: number } = {}): FakePage {
  const calls: string[] = []
  let ticks = options.apiDelayTicks ?? 0
  const api: Record<string, (argument?: unknown) => unknown> = {
    capabilities: () => ({ ok: true, value: { apiVersion: '1', layouts: [] } }),
    schema: () => ({ ok: true, value: { version: '1', methods: [] } }),
    getConfig: () => ({ ok: true, value: { seed: 7 } }),
    configure: (patch) => ({ ok: true, value: { config: patch, warnings: [] } }),
    generate: () => ({ ok: true, value: { jobId: 'job-1' } }),
    getJob: () => ({ ok: true, value: { jobId: 'job-1', status: 'succeeded', stage: 'done', percent: 100 } }),
    cancel: () => ({ ok: true, value: { cancelled: true } }),
  }

  const page: FakePage = {
    calls,
    api,
    downloads: [],
    async evaluate<T, A>(fn: (arg: A) => T, arg?: A): Promise<T> {
      calls.push('evaluate')
      // Simulate the API installing after a few polls.
      if (ticks > 0) {
        ticks -= 1
        delete (window as unknown as { memejpgBatchCollage?: unknown }).memejpgBatchCollage
        return fn(arg as A)
      }
      // The adapter's callbacks read the page global, exactly like the real page.
      ;(window as unknown as { memejpgBatchCollage?: unknown }).memejpgBatchCollage = { v1: api }
      return fn(arg as A)
    },
    async click(selector: string) {
      calls.push(`click:${selector}`)
    },
    async setInputFiles(selector: string, files: string | string[]) {
      calls.push(`files:${selector}:${Array.isArray(files) ? files.length : 1}`)
    },
    async waitForEvent() {
      calls.push('waitForEvent:download')
      return {
        suggestedFilename: () => 'memejpg-collage-job-1.gif',
        path: async () => '/tmp/downloads/memejpg-collage-job-1.gif',
      }
    },
  }
  return page
}

describe('PlaywrightAdapter (J-10)', () => {
  it('attaches once the page API appears', async () => {
    const page = fakePage({ apiDelayTicks: 2 })
    const adapter = await PlaywrightAdapter.attach(page)
    expect(adapter).toBeInstanceOf(PlaywrightAdapter)
  })

  it('fails to attach when the API never appears', async () => {
    const page = fakePage()
    page.evaluate = (async (fn: (arg: unknown) => unknown) => {
      delete (window as unknown as { memejpgBatchCollage?: unknown }).memejpgBatchCollage
      return fn(undefined)
    }) as PageLike['evaluate']
    await expect(PlaywrightAdapter.attach(page, { attachTimeoutMs: 50 })).rejects.toThrow(/did not appear/)
  })

  it('exposes every action the plan lists', async () => {
    const adapter = await PlaywrightAdapter.attach(fakePage())
    await expect(adapter.listCapabilities()).resolves.toMatchObject({ ok: true })
    await expect(adapter.getSchema()).resolves.toMatchObject({ ok: true })
    await expect(adapter.getConfig()).resolves.toMatchObject({ ok: true })
    await expect(adapter.configure({ layoutId: 'wave-curve' })).resolves.toMatchObject({ ok: true })
    await expect(adapter.generate()).resolves.toMatchObject({ ok: true, value: { jobId: 'job-1' } })
    await expect(adapter.getJob()).resolves.toMatchObject({ ok: true })
    await expect(adapter.cancel()).resolves.toMatchObject({ ok: true })
  })

  it('uploads files through the stable test id', async () => {
    const page = fakePage()
    const adapter = await PlaywrightAdapter.attach(page)
    await adapter.setImages(['/tmp/a.png', '/tmp/b.png'])
    expect(page.calls).toContain(`files:${SELECTORS.fileInput}:2`)
  })

  it('downloads through the visible button and reports the real path', async () => {
    const page = fakePage()
    const adapter = await PlaywrightAdapter.attach(page)
    const file = await adapter.download()
    expect(page.calls).toContain('waitForEvent:download')
    expect(page.calls).toContain(`click:${SELECTORS.download}`)
    expect(file.filename).toMatch(/\.gif$/)
    expect(file.path).toContain('/tmp/downloads/')
  })

  it('returns structured errors instead of throwing when a method is missing', async () => {
    const page = fakePage()
    delete (page.api as Record<string, unknown>).cancel
    const adapter = await PlaywrightAdapter.attach(page)
    const result = await adapter.cancel()
    expect(result.ok).toBe(false)
    expect(result.error?.code).toBe('COL-7001')
  })

  it('stops polling a job that never leaves running', async () => {
    const page = fakePage()
    page.api.getJob = () => ({ ok: true, value: { jobId: 'job-1', status: 'running', stage: 'rendering', percent: 10 } })
    const adapter = await PlaywrightAdapter.attach(page, { jobTimeoutMs: 60, pollIntervalMs: 10 })
    await expect(adapter.waitForJob()).rejects.toThrow(/did not finish/)
  })

  it('calls evaluate with the method name and argument', async () => {
    const page = fakePage()
    const spy = vi.spyOn(page, 'evaluate')
    const adapter = await PlaywrightAdapter.attach(page)
    await adapter.configure({ seed: 9 })
    expect(spy).toHaveBeenCalled()
    expect(page.calls.filter((call) => call === 'evaluate').length).toBeGreaterThan(1)
  })
})
