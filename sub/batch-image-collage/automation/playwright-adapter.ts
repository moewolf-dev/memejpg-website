/**
 * `PlaywrightAdapter` (J-10).
 *
 * Wraps the page API in action-shaped methods so an AI tool can call
 * `listCapabilities()`, `configure()`, `generate()`, `getJob()`, `cancel()` and
 * `download()` without knowing which selector or global to touch.
 *
 * It deliberately depends on structural types rather than on `@playwright/test`, so
 * the adapter can be unit-tested with a fake page, and so importing it never pulls
 * Playwright into an app bundle.
 *
 * Two things stay browser-owned (J-13): the directory picker and the download event.
 * `download()` therefore requires a Playwright context configured with
 * `acceptDownloads` and a download directory — the adapter cannot invent one.
 *
 * Capture safety (macOS WindowServer/IOSurface): the adapter intentionally exposes
 * no screenshot/trace/video methods. Do not add automatic capture to this or future
 * adapters; test automation must call Chromium with
 * `PLAYWRIGHT_LEGACY_SCREENSHOT=1` and headless mode, and only the explicit
 * `npm run test:visual` opt-in may use static visual baselines. See
 * `tests/e2e/helpers/capture-safety.ts` and `playwright.config.ts`.
 */

export interface PageLike {
  // Loosely typed on purpose: Playwright's own signature is generic over the argument
  // and the adapter must accept both a real `Page` and a test double.
  evaluate<T, A = unknown>(fn: (arg: A) => T, arg?: A): Promise<T>
  waitForFunction?(fn: () => boolean, options?: { timeout?: number }): Promise<unknown>
  click(selector: string): Promise<void>
  setInputFiles(selector: string, files: string | string[]): Promise<void>
  waitForEvent(event: 'download', options?: { timeout?: number }): Promise<DownloadLike>
}

export interface DownloadLike {
  suggestedFilename(): string
  path(): Promise<string | null>
}

export interface ApiResult<T> {
  ok: boolean
  value?: T
  error?: { code: string; category?: string; message: string }
}

export interface JobSnapshot {
  jobId: string
  status: 'idle' | 'running' | 'paused' | 'succeeded' | 'failed' | 'cancelled'
  stage: string
  percent: number | null
}

export const SELECTORS = {
  fileInput: '[data-testid="collage-file-input"]',
  generate: '[data-testid="collage-generate"]',
  cancel: '[data-testid="collage-cancel"]',
  download: '[data-testid="collage-download"]',
  stage: '[data-testid="collage-task-stage"]',
  job: '[data-testid="collage-task-job"]',
} as const

export interface AdapterOptions {
  /** Time allowed for the page API to install itself after navigation. */
  attachTimeoutMs?: number
  /** Time allowed for a job to finish. */
  jobTimeoutMs?: number
  /** Poll interval while waiting for a job. */
  pollIntervalMs?: number
}

const DEFAULTS: Required<AdapterOptions> = {
  attachTimeoutMs: 15_000,
  jobTimeoutMs: 300_000,
  pollIntervalMs: 250,
}

/** Calls the page API and normalises a thrown error into `{ ok: false }`. */
async function call<T>(page: PageLike, method: string, argument?: unknown): Promise<ApiResult<T>> {
  return await page.evaluate(
    ({ name, arg }: { name: string; arg: unknown }) => {
      const api = (window as unknown as { memejpgBatchCollage?: { v1?: Record<string, unknown> } }).memejpgBatchCollage
        ?.v1
      const fn = api?.[name]
      if (typeof fn !== 'function') {
        return { ok: false, error: { code: 'COL-7001', category: 'automation', message: `missing API method: ${name}` } }
      }
      try {
        return (fn as (value?: unknown) => unknown)(arg) as never
      } catch (error) {
        return {
          ok: false,
          error: { code: 'COL-7900', category: 'automation', message: error instanceof Error ? error.message : String(error) },
        }
      }
    },
    { name: method, arg: argument },
  )
}

export class PlaywrightAdapter {
  private readonly page: PageLike
  private readonly options: Required<AdapterOptions>

  constructor(page: PageLike, options: AdapterOptions = {}) {
    this.page = page
    this.options = { ...DEFAULTS, ...options }
  }

  /** Waits until the page API is installed, then returns a ready adapter. */
  static async attach(page: PageLike, options: AdapterOptions = {}): Promise<PlaywrightAdapter> {
    const adapter = new PlaywrightAdapter(page, options)
    await adapter.waitForApi()
    return adapter
  }

  private async waitForApi(): Promise<void> {
    const deadline = Date.now() + this.options.attachTimeoutMs
    while (Date.now() < deadline) {
      const present = await this.page.evaluate(() =>
        Boolean((window as unknown as { memejpgBatchCollage?: { v1?: unknown } }).memejpgBatchCollage?.v1),
      )
      if (present) return
      if (!this.page.waitForFunction) {
        await new Promise((resolve) => setTimeout(resolve, 100))
        continue
      }
      try {
        await this.page.waitForFunction(
          () => Boolean((window as unknown as { memejpgBatchCollage?: { v1?: unknown } }).memejpgBatchCollage?.v1),
          { timeout: 500 },
        )
        return
      } catch {
        // Keep polling until the overall deadline.
      }
    }
    throw new Error('memejpgBatchCollage.v1 did not appear on the page')
  }

  listCapabilities(): Promise<ApiResult<Record<string, unknown>>> {
    return call(this.page, 'capabilities')
  }

  getSchema(): Promise<ApiResult<{ methods: Array<Record<string, unknown>>; version: string }>> {
    return call(this.page, 'schema')
  }

  getConfig(): Promise<ApiResult<Record<string, unknown>>> {
    return call(this.page, 'getConfig')
  }

  configure(patch: Record<string, unknown>): Promise<ApiResult<{ config: Record<string, unknown>; warnings: unknown[] }>> {
    return call(this.page, 'configure', patch)
  }

  /** Adds images from disk paths (Playwright owns the file dialog). */
  async setImages(files: string | string[]): Promise<void> {
    await this.page.setInputFiles(SELECTORS.fileInput, files)
  }

  /** Starts generation through the page API and returns the job id. */
  async generate(): Promise<ApiResult<{ jobId: string }>> {
    return await call(this.page, 'generate')
  }

  getJob(jobId?: string): Promise<ApiResult<JobSnapshot>> {
    return call(this.page, 'getJob', jobId)
  }

  cancel(jobId?: string): Promise<ApiResult<{ cancelled: boolean }>> {
    return call(this.page, 'cancel', jobId)
  }

  /** Polls until the job leaves `running`, or the timeout expires. */
  async waitForJob(jobId?: string): Promise<JobSnapshot> {
    const deadline = Date.now() + this.options.jobTimeoutMs
    let last: JobSnapshot | undefined
    while (Date.now() < deadline) {
      const result = await this.getJob(jobId)
      if (result.ok && result.value) {
        last = result.value
        if (last.status !== 'running' && last.status !== 'idle' && last.status !== 'paused') return last
      }
      await new Promise((resolve) => setTimeout(resolve, this.options.pollIntervalMs))
    }
    throw new Error(`job did not finish within ${this.options.jobTimeoutMs}ms${last ? ` (last: ${last.status})` : ''}`)
  }

  /**
   * Clicks download and resolves once the browser reports the file. The Playwright
   * context must accept downloads; the adapter does not invent a directory (J-13).
   */
  async download(): Promise<{ filename: string; path: string | null }> {
    const pending = this.page.waitForEvent('download', { timeout: this.options.jobTimeoutMs })
    await this.page.click(SELECTORS.download)
    const download = await pending
    return { filename: download.suggestedFilename(), path: await download.path() }
  }
}
