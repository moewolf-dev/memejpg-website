import { createHash } from 'node:crypto'
import { closeSync, existsSync, ftruncateSync, openSync, readFileSync, unlinkSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

import type { Page } from '@playwright/test'

import { expect, test } from '../helpers/test'

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const API = 'memejpgSha256Dedupe'
const CSV_HEADER = 'role,group_id,member_index,selection_index,file_id,name,bytes,sha256,group_count,group_saved_bytes'

function sha256(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex')
}

function crc32(data: Buffer): number {
  let crc = 0xffffffff
  for (const byte of data) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1
  }
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBytes = Buffer.from(type, 'ascii')
  const out = Buffer.alloc(12 + data.length)
  out.writeUInt32BE(data.length, 0)
  typeBytes.copy(out, 4)
  data.copy(out, 8)
  out.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])), 8 + data.length)
  return out
}

/** Valid 1x1 RGBA PNG with stored (uncompressed) deflate so equal dimensions always produce equal byte lengths. */
function solidPng(rgba: [number, number, number, number]): Buffer {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(1, 0)
  ihdr.writeUInt32BE(1, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const idat = deflateSync(Buffer.from([0, ...rgba]), { level: 0 })
  return Buffer.concat([PNG_SIGNATURE, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))])
}

/** Same pixels as the input PNG but different metadata bytes, injected before IEND. */
function pngWithText(png: Buffer, marker: string): Buffer {
  const iend = png.lastIndexOf(Buffer.from('IEND')) - 4
  return Buffer.concat([png.subarray(0, iend), pngChunk('tEXt', Buffer.from(`Comment\0${marker}`, 'latin1')), png.subarray(iend)])
}

async function waitForApi(page: Page, apiName: string): Promise<void> {
  await expect
    .poll(async () => page.evaluate((name) => Boolean((window as unknown as Record<string, { v1?: unknown }>)[name]?.v1), apiName), { timeout: 10_000 })
    .toBe(true)
}

interface JobSnapshot {
  status?: string
  results?: Array<Record<string, unknown>>
  failures?: Array<Record<string, unknown>>
}

async function readJob(page: Page, apiName: string, jobId: string): Promise<JobSnapshot | undefined> {
  return page.evaluate(
    ({ api, id }) => {
      const holder = (window as unknown as Record<string, { v1: { getJob(input: { jobId: string }): { ok: boolean; value?: JobSnapshot } } }>)[api].v1
      const job = holder.getJob({ jobId: id })
      return job.ok ? job.value : undefined
    },
    { api: apiName, id: jobId },
  )
}

async function waitForJob(page: Page, apiName: string, jobId: string, status = 'succeeded'): Promise<JobSnapshot | undefined> {
  await expect
    .poll(async () => (await readJob(page, apiName, jobId))?.status ?? 'missing', { timeout: 30_000 })
    .toBe(status)
  return readJob(page, apiName, jobId)
}

async function downloadBytes(page: Page, testId: string, namePattern?: RegExp): Promise<{ name: string; bytes: Buffer }> {
  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId(testId).click()
  const download = await downloadPromise
  if (namePattern) expect(download.suggestedFilename()).toMatch(namePattern)
  const path = await download.path()
  return { name: download.suggestedFilename(), bytes: readFileSync(path) }
}

test.describe('B25 image toolkit', () => {
  test('hashes raw bytes with SHA-256, groups exact duplicates with chunked equality, preserves same-name selections and downloads deterministic JSON/CSV', async ({ page }) => {
    test.setTimeout(180_000)
    const base = solidPng([30, 60, 90, 255])
    const red = solidPng([220, 20, 20, 255])
    const green = solidPng([20, 220, 20, 255])
    const meta = pngWithText(base, 'meta=1')
    expect(red.length).toBe(base.length)
    expect(green.length).toBe(base.length)
    expect(meta.length).toBeGreaterThan(base.length)
    expect(sha256(red)).not.toBe(sha256(green))
    expect(sha256(meta)).not.toBe(sha256(base))

    await page.goto('/tools/sha256-dedupe?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, API)
    await expect(page.locator('.toolkit-head h1')).toContainText('SHA-256 dedupe')

    await page.getByTestId('dedupe-file-input').setInputFiles([
      { name: 'a.png', mimeType: 'image/png', buffer: base },
      { name: 'copy-a.png', mimeType: 'image/png', buffer: base },
      { name: 'same.png', mimeType: 'image/png', buffer: red },
      { name: 'same.png', mimeType: 'image/png', buffer: green },
      { name: '=meta.png', mimeType: 'image/png', buffer: meta },
      { name: 'twin.png', mimeType: 'image/png', buffer: base },
      { name: 'twin.png', mimeType: 'image/png', buffer: base },
    ])
    await expect(page.getByTestId('dedupe-file-count')).toContainText('7')
    await expect(page.locator('.tk-file-row[data-testid^="dedupe-file-"]')).toHaveCount(7)
    await expect(page.getByTestId('dedupe-process')).toBeEnabled()

    await page.getByTestId('dedupe-process').click()
    await expect(page.getByTestId('dedupe-result')).toContainText('memejpg-sha256-dedupe.json')
    await expect(page.getByTestId('dedupe-summary')).toContainText('7 files')
    await expect(page.getByTestId('dedupe-summary')).toContainText('1 groups')
    await expect(page.getByTestId('dedupe-groups')).toContainText('g1')
    await expect(page.getByTestId('dedupe-groups')).toContainText(sha256(base))

    const jsonDownload = await downloadBytes(page, 'dedupe-download-json', /^memejpg-sha256-dedupe\.json$/)
    const report = JSON.parse(jsonDownload.bytes.toString('utf8'))
    expect(report).toMatchObject({
      tool: 'sha256-dedupe',
      version: '1.0',
      algorithm: 'SHA-256',
      byteEquality: 'chunked-exact-bytes',
      summary: {
        totalFiles: 7,
        totalBytes: 4 * base.length + red.length + green.length + meta.length,
        uniqueContents: 4,
        duplicateGroups: 1,
        duplicateFiles: 3,
        savedBytes: 3 * base.length,
        savedFormula: 'sum((count-1)*bytes) over duplicateGroups',
      },
    })
    expect(report.notice).toContain('not visual similarity')
    expect(report.notice).toContain('never modified or deleted')
    expect(report.files).toEqual([
      { id: 'dedupe-1', index: 1, name: 'a.png', bytes: base.length, sha256: sha256(base), role: 'original', groupId: 'g1', memberIndex: 1 },
      { id: 'dedupe-2', index: 2, name: 'copy-a.png', bytes: base.length, sha256: sha256(base), role: 'duplicate', groupId: 'g1', memberIndex: 2 },
      { id: 'dedupe-3', index: 3, name: 'same.png', bytes: red.length, sha256: sha256(red), role: 'unique', groupId: null, memberIndex: null },
      { id: 'dedupe-4', index: 4, name: 'same.png', bytes: green.length, sha256: sha256(green), role: 'unique', groupId: null, memberIndex: null },
      { id: 'dedupe-5', index: 5, name: '=meta.png', bytes: meta.length, sha256: sha256(meta), role: 'unique', groupId: null, memberIndex: null },
      { id: 'dedupe-6', index: 6, name: 'twin.png', bytes: base.length, sha256: sha256(base), role: 'duplicate', groupId: 'g1', memberIndex: 3 },
      { id: 'dedupe-7', index: 7, name: 'twin.png', bytes: base.length, sha256: sha256(base), role: 'duplicate', groupId: 'g1', memberIndex: 4 },
    ])
    expect(report.duplicateGroups).toEqual([
      {
        groupId: 'g1',
        sha256: sha256(base),
        bytes: base.length,
        count: 4,
        savedBytes: 3 * base.length,
        members: [
          { id: 'dedupe-1', index: 1, name: 'a.png', bytes: base.length },
          { id: 'dedupe-2', index: 2, name: 'copy-a.png', bytes: base.length },
          { id: 'dedupe-6', index: 6, name: 'twin.png', bytes: base.length },
          { id: 'dedupe-7', index: 7, name: 'twin.png', bytes: base.length },
        ],
      },
    ])
    expect(JSON.stringify(report)).not.toContain('exportedAt')

    const csvDownload = await downloadBytes(page, 'dedupe-download-csv', /^memejpg-sha256-dedupe\.csv$/)
    const csv = csvDownload.bytes.toString('utf8')
    const lines = csv.trimEnd().split('\n')
    expect(lines[0]).toBe(CSV_HEADER)
    expect(lines).toHaveLength(8)
    expect(lines[1]).toBe(`original,g1,1,1,dedupe-1,a.png,${base.length},${sha256(base)},4,${3 * base.length}`)
    expect(lines[2]).toBe(`duplicate,g1,2,2,dedupe-2,copy-a.png,${base.length},${sha256(base)},4,${3 * base.length}`)
    expect(lines[3]).toBe(`unique,,,3,dedupe-3,same.png,${red.length},${sha256(red)},1,0`)
    expect(lines[4]).toBe(`unique,,,4,dedupe-4,same.png,${green.length},${sha256(green)},1,0`)
    expect(csv).toContain("unique,,,5,dedupe-5,'=meta.png,")
    expect(lines[6]).toBe(`duplicate,g1,3,6,dedupe-6,twin.png,${base.length},${sha256(base)},4,${3 * base.length}`)
    expect(lines[7]).toBe(`duplicate,g1,4,7,dedupe-7,twin.png,${base.length},${sha256(base)},4,${3 * base.length}`)

    // Re-running is deterministic and keeps the same group/summary.
    await page.getByTestId('dedupe-process').click()
    await expect(page.getByTestId('dedupe-summary')).toContainText('7 files')
    const repeat = await downloadBytes(page, 'dedupe-download-json', /^memejpg-sha256-dedupe\.json$/)
    expect(repeat.bytes.equals(jsonDownload.bytes)).toBe(true)
  })

  test('explicitly rejects corrupt input, oversized files and enforces the 20-file picker budget without deduplicating names', async ({ page }, testInfo) => {
    test.setTimeout(180_000)
    await page.goto('/tools/sha256-dedupe?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, API)

    const tiny = solidPng([10, 20, 30, 255])
    const many = Array.from({ length: 21 }, (_, index) => ({ name: `many-${index}.png`, mimeType: 'image/png', buffer: tiny }))
    await page.getByTestId('dedupe-file-input').setInputFiles(many)
    await expect(page.getByTestId('dedupe-file-count')).toContainText('20')
    await expect(page.locator('.tk-file-row[data-testid^="dedupe-file-"]')).toHaveCount(20)
    await expect(page.locator('.tk-card .tk-error').first()).toBeVisible()
    const cappedStart = await page.evaluate(() => window.memejpgSha256Dedupe!.v1.process())
    expect(cappedStart.ok).toBe(true)
    if (!cappedStart.ok) return
    const cappedJob = await waitForJob(page, API, cappedStart.value.jobId)
    expect(cappedJob?.results?.[0]).toMatchObject({ dedupe: { summary: { totalFiles: 20, duplicateGroups: 1, duplicateFiles: 19, savedBytes: 19 * tiny.length } } })
    await expect(page.getByTestId('dedupe-groups')).toContainText('g1')

    await page.getByTestId('dedupe-clear-files').click()
    await page.getByTestId('dedupe-file-input').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
    const badStart = await page.evaluate(() => window.memejpgSha256Dedupe!.v1.process())
    expect(badStart.ok).toBe(true)
    if (!badStart.ok) return
    await waitForJob(page, API, badStart.value.jobId, 'failed')
    expect(await page.evaluate(() => window.memejpgSha256Dedupe!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'SHA256-1003' } } })
    await expect(page.getByTestId('dedupe-error')).toBeVisible()

    const oversizedPng = testInfo.outputPath('b25-oversized.png')
    const fd = openSync(oversizedPng, 'w')
    ftruncateSync(fd, 64 * 1024 * 1024 + 1)
    closeSync(fd)
    try {
      await page.getByTestId('dedupe-clear-files').click()
      await page.getByTestId('dedupe-file-input').setInputFiles(oversizedPng)
      const bigStart = await page.evaluate(() => window.memejpgSha256Dedupe!.v1.process())
      expect(bigStart.ok).toBe(true)
      if (!bigStart.ok) return
      await waitForJob(page, API, bigStart.value.jobId, 'failed')
      expect(await page.evaluate(() => window.memejpgSha256Dedupe!.v1.getLastError())).toMatchObject({ ok: true, value: { error: { code: 'SHA256-1004' } } })
      await expect(page.getByTestId('dedupe-error')).toBeVisible()
    } finally {
      if (existsSync(oversizedPng)) unlinkSync(oversizedPng)
    }
  })

  test('exposes versioned API, canonical/hreflang/JSON-LD, sitemap, tool card, docs and automation dialog', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/sha256-dedupe?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, API)
    await expect(page.locator('.toolkit-head h1')).toContainText('SHA-256 dedupe')
    await expect(page.locator('.toolkit-head p')).toContainText(/Exact byte-identical/i)
    expect(await page.getAttribute('link[rel="canonical"]', 'href')).toBe('https://memejpg.com/tools/sha256-dedupe?lang=en')
    expect(await page.locator('link[rel="alternate"][hreflang]').count()).toBe(9)
    expect(await page.locator('link[rel="alternate"][hreflang="zh"]').getAttribute('href')).toContain('/tools/sha256-dedupe?lang=zh')
    expect(await page.locator('link[rel="alternate"][hreflang="x-default"]').getAttribute('href')).toBe('https://memejpg.com/tools/sha256-dedupe')
    expect(await page.title()).toContain('SHA-256 dedupe')
    const jsonLd = await page.evaluate(() => JSON.parse(document.querySelector('script[type="application/ld+json"]')?.textContent ?? '{}'))
    expect(jsonLd).toMatchObject({ '@type': 'SoftwareApplication', url: 'https://memejpg.com/tools/sha256-dedupe' })

    expect(
      await page.evaluate((name) => {
        const api = (window as unknown as Record<string, { v1: { configure(x: unknown): unknown; getJob(x: unknown): unknown; cancel(x: unknown): unknown; getConfig(): unknown; schema(): unknown; capabilities(): unknown } }>)[name].v1
        return { configure: api.configure('bad'), job: api.getJob({}), cancel: api.cancel({ jobId: 'nope' }), config: api.getConfig(), schema: api.schema(), capabilities: api.capabilities() }
      }, API),
    ).toMatchObject({
      configure: { ok: false, error: { code: 'SHA256-1001' } },
      job: { ok: false, error: { code: 'SHA256-1001' } },
      cancel: { ok: false, error: { code: 'SHA256-1001' } },
      config: { ok: true, value: {} },
      schema: { ok: true, value: { version: '1.0' } },
      capabilities: {
        ok: true,
        value: {
          apiVersion: '1.0',
          tool: 'sha256-dedupe',
          input: { formats: ['JPEG', 'PNG', 'WebP', 'GIF', 'AVIF', 'BMP'], maxFiles: 20, maxFileBytes: 67_108_864, maxTotalBytes: 314_572_800 },
          output: { formats: ['application/json', 'text/csv'] },
          algorithm: 'SHA-256',
          byteEquality: 'chunked-exact-bytes',
          modifiesSources: false,
        },
      },
    })
    expect(await page.evaluate((name) => (window as unknown as Record<string, { v1: { process(): Promise<unknown> } }>)[name].v1.process(), API)).toMatchObject({
      ok: false,
      error: { code: 'SHA256-1006' },
    })

    const base = solidPng([30, 60, 90, 255])
    await page.getByTestId('dedupe-file-input').setInputFiles([
      { name: 'api-a.png', mimeType: 'image/png', buffer: base },
      { name: 'api-a-copy.png', mimeType: 'image/png', buffer: base },
    ])
    const started = await page.evaluate((name) => (window as unknown as Record<string, { v1: { process(): Promise<{ ok: boolean; value?: { jobId: string } }> } }>)[name].v1.process(), API)
    expect(started).toMatchObject({ ok: true })
    if (!started.ok || !started.value) return
    const job = await waitForJob(page, API, started.value.jobId)
    expect(job?.results?.[0]).toMatchObject({
      name: 'memejpg-sha256-dedupe.json',
      mime: 'application/json',
      width: 0,
      height: 0,
      csvName: 'memejpg-sha256-dedupe.csv',
      dedupe: {
        algorithm: 'SHA-256',
        duplicateGroups: [{ groupId: 'g1', sha256: sha256(base), count: 2, savedBytes: base.length }],
        summary: { totalFiles: 2, duplicateGroups: 1, duplicateFiles: 1, savedBytes: base.length },
      },
    })

    await page.getByTestId('dedupe-automation-open').click()
    await expect(page.getByTestId('dedupe-api-dialog')).toBeVisible()
    await expect(page.getByTestId('dedupe-api-example')).toContainText(`${API}.v1`)

    await page.goto('/tools?lang=en', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('link', { name: /SHA-256 dedupe/i }).first()).toBeVisible()
    await page.goto('/docs?lang=en', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('docs-guide-sha256-dedupe')).toBeVisible()
    const response = await page.request.get('/sitemap.xml')
    expect(response.status()).toBe(200)
    const sitemap = await response.text()
    expect(sitemap).toContain('<loc>https://memejpg.com/tools/sha256-dedupe</loc>')
    for (const locale of ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de']) {
      expect(sitemap).toContain(`hreflang="${locale}" href="https://memejpg.com/tools/sha256-dedupe?lang=${locale}"`)
    }
  })

  test('renders translated UI in all eight locales and fits a 390px mobile viewport', async ({ page }) => {
    test.setTimeout(180_000)
    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en', zh: 'zh-CN', ja: 'ja', es: 'es', nl: 'nl', ko: 'ko', fr: 'fr', de: 'de',
    }
    for (const locale of locales) {
      await page.goto(`/tools/sha256-dedupe?lang=${locale}`, { waitUntil: 'domcontentloaded' })
      await waitForApi(page, API)
      await expect(page.locator('.toolkit-head h1')).not.toBeEmpty()
      await expect(page.locator('.toolkit-head h1')).not.toContainText('tools.')
      await expect(page.locator('.toolkit-head p')).not.toContainText('tools.')
      expect(await page.evaluate(() => document.documentElement.lang)).toBe(expectedLang[locale])
    }
    await page.goto('/tools/sha256-dedupe?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('SHA-256 图片去重')

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/tools/sha256-dedupe?lang=en', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toBeVisible()
    await expect(page.getByTestId('dedupe-process')).toBeVisible()
    await expect(page.getByTestId('dedupe-file-input')).toBeAttached()
    const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
    expect(width.scroll).toBeLessThanOrEqual(width.client + 1)
  })
})
