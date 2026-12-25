import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '../helpers/test'

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)

test.describe('in-site image-fit tools', () => {
  test('document photo resizer runs a batch and returns the requested 1-inch pixels', async ({ page }) => {
    await page.goto('/tools/document-photo-resizer?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect
      .poll(async () => page.evaluate(() => Boolean(window.memejpgDocumentPhoto?.v1)), { timeout: 10_000 })
      .toBe(true)
    await expect(page.locator('.image-fit-page h1')).toContainText('证件照')

    const caps = await page.evaluate(() => window.memejpgDocumentPhoto!.v1.capabilities())
    expect(caps.ok).toBe(true)
    if (caps.ok) {
      const ids = caps.value.presets.map((preset) => preset.id)
      expect(ids).toEqual(expect.arrayContaining(['cn-1-inch', 'print-2-5-inch', 'cn-3-inch', 'passport-us']))
      expect(caps.value.output.formats).toEqual(expect.arrayContaining(['image/png', 'image/jpeg']))
    }

    await page.getByTestId('imagefit-file-input').setInputFiles([
      fixture('wide-320x80.png'),
      fixture('narrow-tall-200x1600.png'),
    ])
    const configured = await page.evaluate(() =>
      window.memejpgDocumentPhoto!.v1.configure({
        presetId: 'cn-1-inch',
        dpi: 300,
        format: 'image/jpeg',
        fit: 'cover',
      }),
    )
    expect(configured).toMatchObject({ ok: true, value: { config: { width: 295, height: 413 } } })

    const started = await page.evaluate(() => window.memejpgDocumentPhoto!.v1.process())
    expect(started.ok).toBe(true)
    if (!started.ok) return

    await expect
      .poll(
        async () =>
          page.evaluate((jobId) => window.memejpgDocumentPhoto!.v1.getJob({ jobId }), started.value.jobId),
        { timeout: 30_000 },
      )
      .toMatchObject({ ok: true, value: { status: 'succeeded', completed: 2, failed: 0 } })

    const job = await page.evaluate(
      (jobId) => window.memejpgDocumentPhoto!.v1.getJob({ jobId }),
      started.value.jobId,
    )
    expect(job.ok).toBe(true)
    if (!job.ok) return
    expect(job.value.results).toHaveLength(2)
    for (const result of job.value.results) {
      expect(result).toMatchObject({ mime: 'image/jpeg', width: 295, height: 413 })
    }
    await expect(page.getByTestId('imagefit-preview')).toBeVisible()
    const natural = await page
      .getByTestId('imagefit-preview')
      .evaluate((element: HTMLImageElement) => [element.naturalWidth, element.naturalHeight])
    expect(natural).toEqual([295, 413])

    const downloadPromise = page.waitForEvent('download')
    await page.getByTestId('imagefit-download-zip').click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/^memejpg-document-.*\.zip$/)
  })

  test('social avatar maker stays square custom PNG and keeps transparent padding', async ({ page }) => {
    await page.goto('/tools/social-avatar-maker?lang=de', { waitUntil: 'domcontentloaded' })
    await expect
      .poll(async () => page.evaluate(() => Boolean(window.memejpgSocialAvatar?.v1)), { timeout: 10_000 })
      .toBe(true)
    await expect(page.locator('.image-fit-page h1')).toContainText('Avatar')

    await page.getByTestId('imagefit-file-input').setInputFiles([fixture('wide-320x80.png')])
    const configured = await page.evaluate(() =>
      window.memejpgSocialAvatar!.v1.configure({
        presetId: 'custom',
        width: 512,
        format: 'image/png',
        fit: 'contain',
        transparent: true,
      }),
    )
    expect(configured).toMatchObject({ ok: true, value: { config: { width: 512, height: 512 } } })

    const started = await page.evaluate(() => window.memejpgSocialAvatar!.v1.process())
    expect(started.ok).toBe(true)
    if (!started.ok) return
    await expect
      .poll(
        async () =>
          page.evaluate((jobId) => window.memejpgSocialAvatar!.v1.getJob({ jobId }), started.value.jobId),
        { timeout: 30_000 },
      )
      .toMatchObject({ ok: true, value: { status: 'succeeded', failed: 0 } })

    const job = await page.evaluate(
      (jobId) => window.memejpgSocialAvatar!.v1.getJob({ jobId }),
      started.value.jobId,
    )
    expect(job.ok).toBe(true)
    if (!job.ok) return
    expect(job.value.results[0]).toMatchObject({ mime: 'image/png', width: 512, height: 512 })

    // A wide source in contain mode leaves transparent top/bottom bands in PNG.
    await expect(page.getByTestId('imagefit-preview')).toBeVisible()
    const cornerAlpha = await page.getByTestId('imagefit-preview').evaluate((element: HTMLImageElement) => {
      const canvas = document.createElement('canvas')
      canvas.width = 512
      canvas.height = 512
      const context = canvas.getContext('2d')!
      context.drawImage(element, 0, 0)
      return context.getImageData(0, 0, 1, 1).data[3]
    })
    expect(cornerAlpha).toBe(0)
  })

  test('MCP panel exposes the versioned API and the catalogue links both new tools', async ({ page }) => {
    await page.goto('/tools/document-photo-resizer', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('imagefit-automation-open').click()
    await expect(page.getByTestId('imagefit-api-dialog')).toBeVisible()
    await expect(page.getByTestId('imagefit-api-example')).toContainText('window.memejpgDocumentPhoto.v1')

    await page.getByRole('button', { name: /close|关闭/i }).last().click()
    await page.goto('/tools?lang=en', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('link', { name: /Document Photo Resizer/i }).first()).toBeVisible()
    await expect(page.getByRole('link', { name: /Social Avatar Maker/i }).first()).toBeVisible()

    const noFiles = await page.evaluate(() => window.memejpgDocumentPhoto?.v1.process())
    // The API is unmounted after route navigation, so this route should have no stale API.
    expect(noFiles).toBeUndefined()
  })

  test('the help hub is reachable and carries the multilingual in-site guides', async ({ page }) => {
    await page.goto('/docs?lang=fr', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('docs-page')).toBeVisible()
    await expect(page.getByTestId('docs-guide-document-photo-resizer')).toContainText('25,4')
    await expect(page.getByTestId('docs-guide-social-avatar-maker')).toBeVisible()
    await page.getByTestId('docs-search').locator('input').fill('passeport')
    await expect(page.getByTestId('docs-guide-document-photo-resizer')).toBeVisible()
    await expect(page.getByTestId('docs-guide-social-avatar-maker')).toHaveCount(0)
  })

  test('typed DPI values are kept and preset defaults match capabilities', async ({ page }) => {
    await page.goto('/tools/document-photo-resizer?lang=en', { waitUntil: 'domcontentloaded' })
    await expect
      .poll(async () => page.evaluate(() => Boolean(window.memejpgDocumentPhoto?.v1)), { timeout: 10_000 })
      .toBe(true)

    const caps = await page.evaluate(() => window.memejpgDocumentPhoto!.v1.capabilities())
    expect(caps.ok).toBe(true)
    if (!caps.ok) return
    expect(caps.value.presets.find((preset) => preset.id === 'cn-id-card')).toMatchObject({
      width: 358,
      height: 441,
      dpi: 350,
    })

    const configured = await page.evaluate(() =>
      window.memejpgDocumentPhoto!.v1.configure({ presetId: 'cn-id-card' }),
    )
    expect(configured).toMatchObject({
      ok: true,
      value: { config: { width: 358, height: 441, dpi: 350 } },
    })

    const readConfig = () =>
      page.evaluate(() => {
        const result = window.memejpgDocumentPhoto!.v1.getConfig()
        if (!result.ok) throw new Error(result.error.message)
        return result.value
      })
    const dpiInput = page.getByTestId('imagefit-dpi').locator('input')
    await dpiInput.fill('')
    await dpiInput.pressSequentially('600')
    await expect.poll(async () => (await readConfig()).dpi).toBe(600)
    expect(await dpiInput.inputValue()).toBe('600')
    expect(await readConfig()).toMatchObject({ width: 614, height: 756 })

    await dpiInput.fill('9999')
    await dpiInput.blur()
    await expect.poll(async () => dpiInput.inputValue()).toBe('1200')
    expect((await readConfig()).dpi).toBe(1200)
  })

  test('format and fit toggles expose their selected state to assistive tech', async ({ page }) => {
    await page.goto('/tools/social-avatar-maker?lang=en', { waitUntil: 'domcontentloaded' })
    await expect
      .poll(async () => page.evaluate(() => Boolean(window.memejpgSocialAvatar?.v1)), { timeout: 10_000 })
      .toBe(true)

    await expect(page.getByTestId('imagefit-format-png')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('imagefit-format-jpeg')).toHaveAttribute('aria-pressed', 'false')
    await page.getByTestId('imagefit-format-jpeg').click()
    await expect(page.getByTestId('imagefit-format-png')).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByTestId('imagefit-format-jpeg')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('slider', { name: 'JPEG quality' })).toBeVisible()

    await expect(page.getByTestId('imagefit-fit-cover')).toHaveAttribute('aria-pressed', 'true')
    await page.getByTestId('imagefit-fit-contain').click()
    await expect(page.getByTestId('imagefit-fit-cover')).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByTestId('imagefit-fit-contain')).toHaveAttribute('aria-pressed', 'true')
  })

  test('an extreme-ratio SVG is cover-cropped rather than stretched', async ({ page }) => {
    await page.goto('/tools/social-avatar-maker?lang=en', { waitUntil: 'domcontentloaded' })
    await expect
      .poll(async () => page.evaluate(() => Boolean(window.memejpgSocialAvatar?.v1)), { timeout: 10_000 })
      .toBe(true)

    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="10000" height="100" viewBox="0 0 10000 100">' +
      '<rect width="3333" height="100" fill="#0000ff"/>' +
      '<rect x="3333" width="3334" height="100" fill="#ff0000"/>' +
      '<rect x="6667" width="3333" height="100" fill="#00ff00"/></svg>'
    await page
      .getByTestId('imagefit-file-input')
      .setInputFiles({ name: 'panorama.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) })
    await page.evaluate(() =>
      window.memejpgSocialAvatar!.v1.configure({
        presetId: 'custom',
        width: 512,
        format: 'image/png',
        fit: 'cover',
      }),
    )

    const started = await page.evaluate(() => window.memejpgSocialAvatar!.v1.process())
    expect(started.ok).toBe(true)
    if (!started.ok) return
    await expect
      .poll(
        async () =>
          page.evaluate(
            (jobId) => window.memejpgSocialAvatar!.v1.getJob({ jobId }),
            started.value.jobId,
          ),
        { timeout: 30_000 },
      )
      .toMatchObject({ ok: true, value: { status: 'succeeded', failed: 0 } })

    await expect(page.getByTestId('imagefit-preview')).toBeVisible()
    const samples = await page.evaluate(async () => {
      const img = document.querySelector('[data-testid="imagefit-preview"]') as HTMLImageElement
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const context = canvas.getContext('2d')!
      context.drawImage(img, 0, 0)
      return [
        [0, 0],
        [255, 0],
        [511, 0],
        [0, 511],
        [256, 256],
        [511, 511],
      ].map(([x, y]) => Array.from(context.getImageData(x, y, 1, 1).data))
    })
    for (const sample of samples) expect(sample).toEqual([255, 0, 0, 255])
  })

  test('the full-decode fallback still applies cover geometry to a panorama', async ({ page }) => {
    await page.addInitScript(() => {
      const original = window.createImageBitmap.bind(window)
      window.createImageBitmap = ((
        source: ImageBitmapSource,
        ...rest: unknown[]
      ) => {
        const options = rest[rest.length - 1] as ImageBitmapOptions | undefined
        if (options && typeof options === 'object' && 'resizeWidth' in options) {
          return Promise.reject(new Error('resize options unsupported'))
        }
        return (
          original as unknown as (
            source: ImageBitmapSource,
            ...args: unknown[]
          ) => Promise<ImageBitmap>
        )(source, ...rest)
      }) as typeof window.createImageBitmap
    })

    await page.goto('/tools/social-avatar-maker?lang=en', { waitUntil: 'domcontentloaded' })
    await expect
      .poll(async () => page.evaluate(() => Boolean(window.memejpgSocialAvatar?.v1)), { timeout: 10_000 })
      .toBe(true)

    const base64 = await page.evaluate(async () => {
      const canvas = document.createElement('canvas')
      canvas.width = 10000
      canvas.height = 100
      const context = canvas.getContext('2d')!
      context.fillStyle = '#0000ff'
      context.fillRect(0, 0, 3333, 100)
      context.fillStyle = '#ff0000'
      context.fillRect(3333, 0, 3334, 100)
      context.fillStyle = '#00ff00'
      context.fillRect(6667, 0, 3333, 100)
      const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), 'image/png'))
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let text = ''
      for (const byte of bytes) text += String.fromCharCode(byte)
      return btoa(text)
    })
    await page.getByTestId('imagefit-file-input').setInputFiles({
      name: 'panorama.png',
      mimeType: 'image/png',
      buffer: Buffer.from(base64, 'base64'),
    })
    await page.evaluate(() =>
      window.memejpgSocialAvatar!.v1.configure({
        presetId: 'custom',
        width: 512,
        format: 'image/png',
        fit: 'cover',
      }),
    )

    const started = await page.evaluate(() => window.memejpgSocialAvatar!.v1.process())
    expect(started.ok).toBe(true)
    if (!started.ok) return
    await expect
      .poll(
        async () =>
          page.evaluate(
            (jobId) => window.memejpgSocialAvatar!.v1.getJob({ jobId }),
            started.value.jobId,
          ),
        { timeout: 30_000 },
      )
      .toMatchObject({ ok: true, value: { status: 'succeeded', failed: 0 } })

    await expect(page.getByTestId('imagefit-preview')).toBeVisible()
    const samples = await page.evaluate(async () => {
      const img = document.querySelector('[data-testid="imagefit-preview"]') as HTMLImageElement
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const context = canvas.getContext('2d')!
      context.drawImage(img, 0, 0)
      return [
        [0, 0],
        [256, 256],
        [511, 511],
      ].map(([x, y]) => Array.from(context.getImageData(x, y, 1, 1).data))
    })
    for (const sample of samples) expect(sample).toEqual([255, 0, 0, 255])
  })

  test('a file that sniffs as PNG but cannot decode reports FIT-1002', async ({ page }) => {
    await page.goto('/tools/social-avatar-maker?lang=en', { waitUntil: 'domcontentloaded' })
    await expect
      .poll(async () => page.evaluate(() => Boolean(window.memejpgSocialAvatar?.v1)), { timeout: 10_000 })
      .toBe(true)

    const headerOnly = readFileSync(fixture('wide-320x80.png')).subarray(0, 33)
    await page
      .getByTestId('imagefit-file-input')
      .setInputFiles({ name: 'truncated.png', mimeType: 'image/png', buffer: headerOnly })
    const started = await page.evaluate(() => window.memejpgSocialAvatar!.v1.process())
    expect(started.ok).toBe(true)
    if (!started.ok) return
    await expect
      .poll(
        async () =>
          page.evaluate(
            (jobId) => window.memejpgSocialAvatar!.v1.getJob({ jobId }),
            started.value.jobId,
          ),
        { timeout: 30_000 },
      )
      .toMatchObject({ ok: true, value: { status: 'failed', failed: 1 } })

    expect(await page.evaluate(() => window.memejpgSocialAvatar!.v1.getLastError())).toMatchObject({
      ok: true,
      value: { error: { code: 'FIT-1002' } },
    })
    await expect(page.getByTestId('imagefit-failures')).toContainText('truncated.png')
    await expect(page.getByTestId('imagefit-failures')).toContainText(
      'Could not read truncated.png. The file may be damaged or use an unsupported encoding.',
    )
  })

  test('docs hash targets clear the fixed header and the Dutch title fits a phone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 })
    await page.goto('/docs?lang=nl#document-photo-resizer', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('docs-page')).toBeVisible()
    await expect.poll(async () => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)

    const geometry = await page.evaluate(() => {
      const target = document.getElementById('document-photo-resizer')
      const header = document.querySelector('header') ?? document.querySelector('.v-app-bar')
      return {
        top: target?.getBoundingClientRect().top ?? -1,
        headerBottom: header?.getBoundingClientRect().bottom ?? 0,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }
    })
    expect(geometry.top).toBeGreaterThanOrEqual(geometry.headerBottom - 1)
    expect(geometry.overflow).toBeLessThanOrEqual(1)
  })
})
