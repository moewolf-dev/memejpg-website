import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { test, expect } from '../helpers/test'

/**
 * Automation surface (J-01 … J-07): the page must be drivable without touching
 * the UI, and must refuse everything it is not allowed to do.
 */

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)

test.describe('page API', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    // The API is installed when the view mounts; waiting for the page API itself
    // avoids racing the mount now that the load event can fire earlier.
    await expect
      .poll(async () => page.evaluate(() => Boolean(window.memejpgBatchCollage?.v1)), { timeout: 10_000 })
      .toBe(true)
  })

  test('exposes versioned capabilities', async ({ page }) => {
    const caps = await page.evaluate(() => window.memejpgBatchCollage!.v1.capabilities())

    expect(caps.ok).toBe(true)
    if (!caps.ok) return
    expect(caps.value.apiVersion).toBe('1')
    expect(caps.value.tool).toBe('batch-image-collage')
    expect(caps.value.layouts).toHaveLength(30)
    // L-03: every layout advertises its range, ratio sensitivity and seed behaviour.
    for (const layout of caps.value.layouts) {
      expect(['low', 'medium', 'high'], layout.id).toContain(layout.aspectSensitivity)
      expect(typeof layout.seedSensitive, layout.id).toBe('boolean')
      expect(layout.recommendedCount).toBeGreaterThanOrEqual(layout.minCount)
      expect(layout.recommendedCount).toBeLessThanOrEqual(layout.maxCount)
    }
    // The featured list is derived from the data (all social sizes + store sizes).
    expect(caps.value.presets.length).toBeGreaterThanOrEqual(30)
    const presetIds = caps.value.presets.map((preset: { id: string }) => preset.id)
    for (const expected of ['ig-feed', 'threads-square', 'bluesky-landscape', 'snapchat-ad', 'bilibili-cover']) {
      expect(presetIds, expected).toContain(expected)
    }
    expect(caps.value.output.maxEdge).toBe(4096)
    expect(caps.value.input.maxPixels).toBe(16_777_216)
    // The page must advertise what the browser can actually encode.
    expect(caps.value.output.mimes).toContain('image/png')
  })

  test('runs a full generate cycle through the API', async ({ page }) => {
    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('solid-green-48x64.png'),
      fixture('solid-blue-64x64.png'),
    ])
    await expect(page.getByText('3 images ready')).toBeVisible()

    const configured = await page.evaluate(() =>
      window.memejpgBatchCollage!.v1.configure({
        layoutId: 'nine-grid',
        output: { width: 512, height: 512 },
        seed: 42,
      }),
    )
    expect(configured.ok).toBe(true)
    if (configured.ok) expect(configured.value.config.layoutId).toBe('nine-grid')

    const started = await page.evaluate(() => window.memejpgBatchCollage!.v1.generate({ mime: 'image/png' }))
    expect(started.ok).toBe(true)
    if (!started.ok) return
    const jobId = started.value.jobId
    expect(jobId).not.toBe('')

    await expect
      .poll(async () => page.evaluate((id) => window.memejpgBatchCollage!.v1.getJob({ jobId: id }), jobId), {
        timeout: 45_000,
      })
      .toMatchObject({ ok: true, value: { status: 'succeeded' } })

    const job = await page.evaluate((id) => window.memejpgBatchCollage!.v1.getJob({ jobId: id }), jobId)
    expect(job.ok).toBe(true)
    if (!job.ok) return
    expect(job.value.files[0]).toMatchObject({ mime: 'image/png', width: 512, height: 512 })
  })

  test('rejects bad payloads with COL-7001 instead of throwing', async ({ page }) => {
    const sync = await page.evaluate(() => {
      const v1 = window.memejpgBatchCollage!.v1
      return {
        configureNumber: v1.configure(42),
        getJobMissing: v1.getJob({}),
        cancelUnknown: v1.cancel({ jobId: 'nope' }),
      }
    })

    expect(sync.configureNumber.ok).toBe(false)
    expect(sync.getJobMissing.ok).toBe(false)
    expect(sync.cancelUnknown.ok).toBe(false)
    if (!sync.configureNumber.ok) expect(sync.configureNumber.error.code).toBe('COL-7001')
    if (!sync.getJobMissing.ok) expect(sync.getJobMissing.error.code).toBe('COL-7001')
    if (!sync.cancelUnknown.ok) expect(sync.cancelUnknown.error.code).toBe('COL-7001')

    // Async methods must be returned from evaluate directly: Playwright awaits
    // the top-level promise, but not promises nested inside a returned object.
    const badMime = await page.evaluate(() => window.memejpgBatchCollage!.v1.generate({ mime: 'image/gif' }))
    expect(badMime.ok).toBe(false)
    if (!badMime.ok) expect(badMime.error.code).toBe('COL-7001')
  })

  test('refuses to generate without user-authorised files', async ({ page }) => {
    const result = await page.evaluate(() => window.memejpgBatchCollage!.v1.generate())
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('COL-7001')
    expect(result.error.message).toContain('no images')
  })

  test('clamps hostile configuration instead of accepting it', async ({ page }) => {
    const result = await page.evaluate(() =>
      window.memejpgBatchCollage!.v1.configure({ output: { width: 99999, height: 99999 }, count: 999 }),
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.config.output.width).toBeLessThanOrEqual(4096)
    expect(result.value.config.count).toBeLessThanOrEqual(30)
  })

  test('shows the same contract in the page panel', async ({ page }) => {
    await page.getByTestId('collage-automation-open').click()
    const panel = page.getByTestId('collage-automation-panel')
    await expect(panel).toBeVisible()

    const capabilities = await page.getByTestId('collage-api-capabilities').textContent()
    expect(capabilities).toContain('"apiVersion": "1"')
    await expect(page.getByTestId('collage-api-playwright')).toContainText('memejpgBatchCollage')
  })
})

test.describe('schema discovery (J-12)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect
      .poll(async () => page.evaluate(() => Boolean(window.memejpgBatchCollage?.v1)), { timeout: 10_000 })
      .toBe(true)
  })

  test('describes every method with input and output schemas', async ({ page }) => {
    const result = await page.evaluate(() => window.memejpgBatchCollage!.v1.schema())
    expect(result.ok).toBe(true)
    if (!result.ok) return

    const names = result.value.methods.map((method) => method.name)
    for (const expected of ['capabilities', 'getConfig', 'configure', 'generate', 'getJob', 'cancel', 'schema']) {
      expect(names, expected).toContain(expected)
    }
    for (const method of result.value.methods) {
      expect(method.summary.length, method.name).toBeGreaterThan(8)
      expect(method.input, method.name).toBeTruthy()
      expect(method.output, method.name).toBeTruthy()
    }
  })

  test('the automation dialog shows the same schema', async ({ page }) => {
    await page.getByTestId('collage-automation-open').click()
    const dialog = page.getByTestId('collage-automation-panel')
    await expect(dialog).toBeVisible()
    // The panel renders the same method list the API returns.
    await expect(dialog).toContainText('capabilities')
    await expect(dialog).toContainText('generate')
  })
})

test.describe('throttling and audit (J-14)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect
      .poll(async () => page.evaluate(() => Boolean(window.memejpgBatchCollage?.v1)), { timeout: 10_000 })
      .toBe(true)
  })

  test('records calls without arguments and exposes them through audit()', async ({ page }) => {
    const trail = await page.evaluate(() => {
      const api = window.memejpgBatchCollage!.v1
      api.capabilities()
      api.getConfig()
      const result = api.audit()
      return result.ok ? result.value.events : []
    })

    expect(trail.length).toBeGreaterThanOrEqual(2)
    expect(trail.map((event: { method: string }) => event.method)).toEqual(
      expect.arrayContaining(['capabilities', 'getConfig']),
    )
    for (const event of trail as unknown as Array<Record<string, unknown>>) {
      // Nothing argument-shaped: no file names, no absolute paths, no payloads.
      for (const key of Object.keys(event)) {
        expect(['at', 'method', 'ok', 'code', 'durationMs']).toContain(key)
      }
      expect(JSON.stringify(event)).not.toMatch(/\/(Users|home|tmp|Volumes)\//)
    }
  })

  test('rejects a generate burst with a rate-limit code', async ({ page }) => {
    const codes = await page.evaluate(async () => {
      const api = window.memejpgBatchCollage!.v1
      const results = []
      for (let index = 0; index < 14; index += 1) {
        const result = await api.generate()
        results.push(result.ok ? 'ok' : result.error.code)
      }
      return results
    })
    // No images are selected, so most calls fail with the schema code; the burst must
    // still end in a rate-limit code rather than being allowed forever.
    expect(codes).toContain('COL-7002')
  })
})
