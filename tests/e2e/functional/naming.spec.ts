import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '../helpers/test'

/**
 * Filename templates: the user decides how downloaded files are named, and the preview
 * shows the real result before anything is generated.
 */

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)

test.describe('file name template', () => {
  test('names two outputs from the template', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-drop-zone')).toBeVisible()
    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('solid-green-48x64.png'),
    ])
    await expect(page.getByText('2 images ready')).toBeVisible()

    // Two outputs first: `{total}` is the batch size, and the preview is live.
    await page.evaluate(() => window.memejpgBatchCollage!.v1.configure({ count: 2 }))

    const field = page.getByTestId('collage-naming').locator('input')
    await field.fill('{date}-{index}-of-{total}-{width}x{height}')
    await expect(page.getByTestId('collage-naming-preview')).toContainText(/\d{4}-\d{2}-\d{2}-001-of-002-1080x1080\.png/)

    await page.getByTestId('collage-generate').click()
    await expect(page.getByTestId('collage-task-stage')).toContainText('Done', { timeout: 120_000 })

    const downloadPromise = page.waitForEvent('download', { timeout: 30_000 })
    await page.getByTestId('collage-download').click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/\.zip$/)

    // Read the archive: the template must reach the entries, not just the UI preview.
    const stream = await download.createReadStream()
    const chunks: Buffer[] = []
    for await (const chunk of stream) chunks.push(Buffer.from(chunk))
    const { unzipSync } = await import('fflate')
    const entries = Object.keys(unzipSync(new Uint8Array(Buffer.concat(chunks))))
    expect(entries).toHaveLength(2)
    for (const entry of entries) {
      expect(entry).toMatch(/^\d{4}-\d{2}-\d{2}-00[12]-of-002-1080x1080\.png$/)
    }
  })

  test('a single output keeps the templated name', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-drop-zone')).toBeVisible()
    await page.getByTestId('collage-file-input').setInputFiles([fixture('solid-red-64x48.png')])
    await expect(page.getByText('1 image ready')).toBeVisible()

    await page.getByTestId('collage-naming').locator('input').fill('my-{preset}-{index}')
    await expect(page.getByTestId('collage-naming-preview')).toContainText('my-001.png')

    await page.getByTestId('collage-generate').click()
    await expect(page.getByTestId('collage-task-stage')).toContainText('Done', { timeout: 120_000 })

    const downloadPromise = page.waitForEvent('download', { timeout: 30_000 })
    await page.getByTestId('collage-download').click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/^my-001\.png$/)
  })

  test('an unknown placeholder is reported without breaking the preview', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-drop-zone')).toBeVisible()

    await page.getByTestId('collage-naming').locator('input').fill('{date}-{nope}')
    await expect(page.getByTestId('collage-naming')).toContainText(/Unknown placeholder|未知占位符/i)
    await expect(page.getByTestId('collage-naming-preview')).toBeVisible()
  })
})
