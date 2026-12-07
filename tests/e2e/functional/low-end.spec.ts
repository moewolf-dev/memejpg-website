import { expect, test } from '../helpers/test'

/**
 * Low-end devices (§11.4).
 *
 * `detectDeviceTier` had unit tests but was never called by the app, so a 2 GB phone
 * was treated like a workstation. These tests emulate such a device and assert the
 * behaviours the tier is supposed to change — and, just as important, the ones it must
 * not change: a low-end device can still produce a 1080×1080 collage.
 */

const LOW_END = {
  deviceMemory: 2,
  hardwareConcurrency: 2,
}

test.describe('low-end device', () => {
  test.beforeEach(async ({ context }) => {
    await context.addInitScript((probe: { deviceMemory: number; hardwareConcurrency: number }) => {
      Object.defineProperty(navigator, 'deviceMemory', { configurable: true, get: () => probe.deviceMemory })
      Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, get: () => probe.hardwareConcurrency })
    }, LOW_END)
  })

  test('reports the low tier and a reduced batch cap', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect.poll(async () => page.evaluate(() => Boolean(window.memejpgBatchCollage?.v1)), { timeout: 10_000 }).toBe(true)

    const caps = await page.evaluate(() => window.memejpgBatchCollage!.v1.capabilities())
    expect(caps.ok).toBe(true)
    if (!caps.ok) return

    const device = (caps.value as unknown as { device: { tier: string; batchMax: number; residentInputPixels: number; deviceMemory?: number } }).device
    expect(device.tier).toBe('low')
    expect(device.batchMax).toBe(10)
    expect(device.residentInputPixels).toBe(8_294_400)
    expect(device.deviceMemory).toBe(2)
  })

  test('still produces a 1080×1080 collage', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-drop-zone')).toBeVisible()
    await page.getByTestId('collage-file-input').setInputFiles([
      { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(RED_PNG, 'base64') },
      { name: 'b.png', mimeType: 'image/png', buffer: Buffer.from(GREEN_PNG, 'base64') },
    ])
    await expect(page.getByText('2 images ready')).toBeVisible()

    await page.getByTestId('collage-generate').click()
    await expect(page.getByTestId('collage-task-stage')).toContainText('Done', { timeout: 180_000 })
    await expect(page.getByTestId('collage-download')).toBeEnabled()
  })

  test('a batch above the cap is clamped, not silently attempted', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect.poll(async () => page.evaluate(() => Boolean(window.memejpgBatchCollage?.v1)), { timeout: 10_000 }).toBe(true)

    const applied = await page.evaluate(() => {
      const result = window.memejpgBatchCollage!.v1.configure({ count: 30 })
      return result.ok ? (result.value as unknown as { config: { count: number } }).config.count : -1
    })
    expect(applied).toBeLessThanOrEqual(10)
    expect(applied).toBeGreaterThan(0)
  })

  test('cancelling still works with a single worker', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-drop-zone')).toBeVisible()
    await page.getByTestId('collage-file-input').setInputFiles([
      { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(RED_PNG, 'base64') },
      { name: 'b.png', mimeType: 'image/png', buffer: Buffer.from(GREEN_PNG, 'base64') },
    ])
    await expect(page.getByText('2 images ready')).toBeVisible()

    await page.evaluate(() => window.memejpgBatchCollage!.v1.configure({ count: 6 }))
    await page.getByTestId('collage-generate').click()
    const cancel = page.getByTestId('collage-cancel')
    await expect(cancel).toBeVisible({ timeout: 30_000 })

    // allow-silent: on a two-image batch the button can vanish between the visibility
    // check and the click; the assertion below accepts either outcome, which is the
    // point of this test (no deadlock on a single-worker tier).
    await cancel.click({ timeout: 10_000 }).catch(() => undefined)

    // A two-image batch can finish between the click and the assertion. What this
    // test guards is that cancellation does not deadlock on a single-worker tier;
    // the exact cancelled-vs-finished semantics have their own spec.
    const stage = page.getByTestId('collage-task-stage')
    await expect(stage).toContainText(/Cancel|Done/i, { timeout: 120_000 })
    const text = (await stage.innerText()).trim()
    if (!/cancel/i.test(text)) {
      test.info().annotations.push({ type: 'cancel', description: `batch finished before the cancel landed (${text})` })
    }
    // Either way the run is over and the UI is usable again.
    await expect(page.getByTestId('collage-generate')).toBeEnabled({ timeout: 30_000 })
  })
})

/** Two tiny PNGs; inlined so the test works against the built preview as well. */
const RED_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAEAAAAAwCAIAAAAuKetIAAAAjElEQVR42u3XMQrAIBBE0TmO9z9P7rISsDAQMaWffLG0mCnUfalpXa1t92nng05fVUGnHwW46e8C6PSfChx+y4NOvymAeGGDTr8sAPrdgk7/UgA3WQSd/lEAOtUFnX4UQE/U0QN6QA/oAT2gB/SAHtADekAP6AE9oAf0gB7QA3pAD+gBPaAH9MDvPNABcVuEHtzhO3cAAAAASUVORK5CYII='
const GREEN_PNG = 'iVBORw0KGgoAAAANSUhEUgAAADAAAABACAIAAADTQmMRAAAAkElEQVR42u3WMQqAMBAF0X8cz+SJvdWKkEJBiY3JgBNSppgi7L7U6Szb2r1fvw+qpqqCqmlBnJojCFXzKmjwrw+qphM0ZSIEVfMYNHFaBlVzEzR9kwRVcwmCbNmgaloQSiDRQ3pID+khPaSH9JAe0kN6SA/pIT2kh/SQHtJDekgP6SE9pIf0kB7SQ3roxx7aAVroki1Gtp3sAAAAAElFTkSuQmCC'

test.describe('constrained environment', () => {
  test('an iPhone-sized viewport has no horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-drop-zone')).toBeVisible()

    const overflow = await page.evaluate(() => {
      const doc = document.documentElement
      return doc.scrollWidth - doc.clientWidth
    })
    expect(overflow).toBeLessThanOrEqual(1)
    await expect(page.getByTestId('collage-generate')).toBeVisible()
  })

  test('a 4× slower CPU still finishes a 1080×1080 generation', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'CPU throttling is a Chromium CDP feature')
    const client = await context.newCDPSession(page)
    await client.send('Emulation.setCPUThrottlingRate', { rate: 4 })

    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-drop-zone')).toBeVisible()
    await page.getByTestId('collage-file-input').setInputFiles([
      { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(RED_PNG, 'base64') },
      { name: 'b.png', mimeType: 'image/png', buffer: Buffer.from(GREEN_PNG, 'base64') },
    ])
    await expect(page.getByText('2 images ready')).toBeVisible()

    const started = Date.now()
    await page.getByTestId('collage-generate').click()
    await expect(page.getByTestId('collage-task-stage')).toContainText('Done', { timeout: 180_000 })
    const elapsed = Date.now() - started

    // The point is not a threshold but that the task completes at all under
    // throttling; the number is logged so a regression shows up as a trend.
    console.log(`[low-end] 1080² generation under 4x CPU throttle: ${elapsed}ms`)
    await expect(page.getByTestId('collage-download')).toBeEnabled()
    await client.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  })
})
