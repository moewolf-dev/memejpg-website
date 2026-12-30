import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type { Page } from '@playwright/test'

import { expect, test } from '../helpers/test'

/**
 * Cross-engine import -> process -> download regression for the route-split
 * architecture: one legacy custom view (image-diff), one generic B14 workbench
 * descriptor (add-border), the shared image-fit workbench (document photo),
 * the independent collage entry, and B25 SHA-256 dedupe.
 */

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)
const PNG_SIGNATURE = '89504e470d0a1a0a'

async function waitForApi(page: Page, apiName: string): Promise<void> {
  await expect
    .poll(
      async () =>
        page.evaluate((name) => Boolean((window as unknown as Record<string, { v1?: unknown }>)[name]?.v1), apiName),
      { timeout: 10_000 },
    )
    .toBe(true)
}

async function downloadBytes(page: Page, testId: string, namePattern?: RegExp): Promise<{ name: string; bytes: Buffer }> {
  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId(testId).click()
  const download = await downloadPromise
  if (namePattern) expect(download.suggestedFilename()).toMatch(namePattern)
  const target = await download.path()
  return { name: download.suggestedFilename(), bytes: readFileSync(target) }
}

async function setControl(page: Page, testId: string, value: string): Promise<void> {
  await page.getByTestId(testId).evaluate((element, next) => {
    const input = element as HTMLInputElement
    input.value = next
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }, value)
}

test.describe('route-split architecture regression', () => {
  test('legacy image-diff view imports, processes and downloads a PNG heatmap', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/image-diff?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgImageDiff')
    await page.getByTestId('diff-file-a').setInputFiles(fixture('size-512x512.png'))
    await page.getByTestId('diff-file-b').setInputFiles(fixture('transparent-512.png'))
    await expect(page.getByTestId('diff-process')).toBeEnabled()
    await page.getByTestId('diff-process').click()
    await expect(page.getByTestId('diff-download')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('diff-preview')).toBeVisible()
    const out = await downloadBytes(page, 'diff-download', /^memejpg-diff-.*\.png$/)
    expect(out.bytes.subarray(0, 8).toString('hex')).toBe(PNG_SIGNATURE)
    expect(out.bytes.readUInt32BE(16)).toBe(512)
    expect(out.bytes.readUInt32BE(20)).toBe(512)
  })

  test('generic B14 workbench add-border imports, processes and downloads padded PNG', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/add-border?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgAddBorder')
    await setControl(page, 'border-top', '2')
    await setControl(page, 'border-right', '3')
    await setControl(page, 'border-bottom', '4')
    await setControl(page, 'border-left', '5')
    await setControl(page, 'border-color', '#102030')
    await page.getByTestId('border-file-input').setInputFiles(fixture('solid-red-64x48.png'))
    await expect(page.getByTestId('border-process')).toBeEnabled()
    await page.getByTestId('border-process').click()
    await expect(page.getByTestId('border-result')).toContainText('solid-red-64x48-border.png', { timeout: 30_000 })
    await expect(page.getByTestId('border-summary')).toContainText('2/3/4/5 · #102030')
    const out = await downloadBytes(page, 'border-download', /^solid-red-64x48-border\.png$/)
    expect(out.bytes.subarray(0, 8).toString('hex')).toBe(PNG_SIGNATURE)
    expect(out.bytes.readUInt32BE(16)).toBe(64 + 5 + 3)
    expect(out.bytes.readUInt32BE(20)).toBe(48 + 2 + 4)
  })

  test('shared image-fit workbench document-photo route imports, processes and downloads ZIP', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/document-photo-resizer?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgDocumentPhoto')
    await page.getByTestId('imagefit-file-input').setInputFiles([
      fixture('wide-320x80.png'),
      fixture('narrow-tall-200x1600.png'),
    ])
    await expect(page.getByTestId('imagefit-process')).toBeEnabled()
    await page.getByTestId('imagefit-process').click()
    await expect(page.getByTestId('imagefit-download-zip')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('imagefit-preview')).toBeVisible()
    const out = await downloadBytes(page, 'imagefit-download-zip', /^memejpg-document-.*\.zip$/)
    expect(out.bytes.subarray(0, 4).toString('hex')).toBe('504b0304')
  })

  test('collage route imports, generates and downloads PNG', async ({ page }) => {
    test.setTimeout(150_000)
    await page.goto('/tools/batch-image-collage?lang=en', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: 'Batch Image Collage Maker' })).toBeVisible()
    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('solid-green-48x64.png'),
      fixture('solid-blue-64x64.png'),
    ])
    await expect(page.getByText('3 images ready')).toBeVisible()
    await page.getByTestId('collage-generate').click()
    await expect(page.getByTestId('collage-preview')).toBeVisible({ timeout: 60_000 })
    const out = await downloadBytes(page, 'collage-download', /^free-grid-001-1080x1080\.png$/)
    expect(out.bytes.subarray(0, 8).toString('hex')).toBe(PNG_SIGNATURE)
    expect(out.bytes.readUInt32BE(16)).toBe(1080)
    expect(out.bytes.readUInt32BE(20)).toBe(1080)
  })

  test('B25 SHA-256 dedupe imports, groups identical bytes and downloads JSON + CSV', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/sha256-dedupe?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgSha256Dedupe')
    const red = readFileSync(fixture('solid-red-64x48.png'))
    const blue = readFileSync(fixture('solid-blue-64x64.png'))
    await page.getByTestId('dedupe-file-input').setInputFiles([
      { name: 'a.png', mimeType: 'image/png', buffer: red },
      { name: 'a-copy.png', mimeType: 'image/png', buffer: red },
      { name: 'b.png', mimeType: 'image/png', buffer: blue },
    ])
    await expect(page.getByTestId('dedupe-file-count')).toContainText('3')
    await expect(page.getByTestId('dedupe-process')).toBeEnabled()
    await page.getByTestId('dedupe-process').click()
    await expect(page.getByTestId('dedupe-result')).toContainText('memejpg-sha256-dedupe.json', { timeout: 30_000 })
    await expect(page.getByTestId('dedupe-summary')).toContainText('1 groups')
    const json = await downloadBytes(page, 'dedupe-download-json', /^memejpg-sha256-dedupe\.json$/)
    const report = JSON.parse(json.bytes.toString('utf8')) as {
      summary: { totalFiles: number; duplicateGroups: number; duplicateFiles: number; savedBytes: number }
      duplicateGroups: Array<{ count: number; members: Array<{ name: string }> }>
    }
    expect(report.summary).toMatchObject({
      totalFiles: 3,
      duplicateGroups: 1,
      duplicateFiles: 1,
      savedBytes: red.length,
    })
    expect(report.duplicateGroups[0].members.map((member) => member.name)).toEqual(['a.png', 'a-copy.png'])
    const csv = await downloadBytes(page, 'dedupe-download-csv', /^memejpg-sha256-dedupe\.csv$/)
    const lines = csv.bytes.toString('utf8').trimEnd().split('\n')
    expect(lines).toHaveLength(4)
    expect(lines[0]).toBe(
      'role,group_id,member_index,selection_index,file_id,name,bytes,sha256,group_count,group_saved_bytes',
    )
    expect(lines[1]).toMatch(/^original,g1,1,1,dedupe-1,a\.png,/)
    expect(lines[2]).toMatch(/^duplicate,g1,2,2,dedupe-2,a-copy\.png,/)
  })
})
