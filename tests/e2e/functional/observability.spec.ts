import { expect, test } from '../helpers/test'

/**
 * Local observability: errors are captured, redacted, shown in the diagnostics panel,
 * and can be downloaded as JSON. Nothing is sent anywhere — that is the product's
 * privacy promise, so the test asserts the report is a local file.
 */

test.describe('diagnostics', () => {
  test('captures a page error, redacts the path and offers a download', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-drop-zone')).toBeVisible()

    await page.evaluate(() => {
      window.dispatchEvent(
        new ErrorEvent('error', {
          message: 'decode failed for /Users/ann/secret-photo.png',
          filename: 'https://memejpg.com/tools/batch-image-collage?token=abc',
        }),
      )
    })

    const errors = page.getByTestId('collage-captured-errors')
    await expect(errors).toBeVisible()
    const text = await errors.innerText()
    expect(text).toContain('<path>')
    expect(text).not.toContain('/Users/ann')
    expect(text).not.toContain('secret-photo.png')

    const downloadPromise = page.waitForEvent('download', { timeout: 30_000 })
    await page.getByTestId('collage-diagnostics-download').click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/^memejpg-collage-diagnostics-.*\.json$/)

    const stream = await download.createReadStream()
    const chunks: Buffer[] = []
    for await (const chunk of stream) chunks.push(Buffer.from(chunk))
    const report = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
      schema: number
      errors: Array<{ message: string; source?: string }>
      device: { tier: string } | null
    }

    expect(report.schema).toBe(1)
    expect(report.errors.length).toBeGreaterThan(0)
    expect(JSON.stringify(report)).not.toContain('/Users/ann')
    expect(report.errors[0].source).toBe('https://memejpg.com')
    expect(report.device?.tier).toBeTruthy()
  })

  test('captures an unhandled promise rejection', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-drop-zone')).toBeVisible()

    await page.evaluate(() => {
      void Promise.reject(new Error('boom from /home/ann/project'))
    })
    await expect(page.getByTestId('collage-captured-errors')).toBeVisible()
    await expect(page.getByTestId('collage-captured-errors')).toContainText('boom from <path>')
  })

  test('a healthy page shows no error block', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-drop-zone')).toBeVisible()
    await expect(page.getByTestId('collage-captured-errors')).toHaveCount(0)
  })
})
