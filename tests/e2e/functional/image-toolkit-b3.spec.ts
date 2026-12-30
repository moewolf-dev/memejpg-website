import { readFileSync } from 'node:fs'

import type { Page } from '@playwright/test'

import { expect, test } from '../helpers/test'

async function downloadBytes(page: Page, testId: string, namePattern?: RegExp): Promise<{ name: string; bytes: Buffer }> {
  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId(testId).click()
  const download = await downloadPromise
  if (namePattern) expect(download.suggestedFilename()).toMatch(namePattern)
  const path = await download.path()
  return { name: download.suggestedFilename(), bytes: readFileSync(path) }
}

async function waitForApi(page: Page, apiName: string): Promise<void> {
  await expect
    .poll(async () => page.evaluate((name) => Boolean((window as unknown as Record<string, { v1?: unknown }>)[name]?.v1), apiName), {
      timeout: 10_000,
    })
    .toBe(true)
}

async function canvasPng(page: Page, width: number, height: number, kind: string): Promise<Buffer> {
  const base64 = await page.evaluate(
    async ({ width, height, kind }: { width: number; height: number; kind: string }) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')!
      if (kind === 'mosaic-source') {
        ctx.fillStyle = '#e53935'
        ctx.fillRect(0, 0, width / 2, height)
        ctx.fillStyle = '#1e88e5'
        ctx.fillRect(width / 2, 0, width / 2, height)
      } else if (kind === 'palette-swatches') {
        ctx.fillStyle = '#e53935'
        ctx.fillRect(0, 0, width * 0.6, height)
        ctx.fillStyle = '#1e88e5'
        ctx.fillRect(width * 0.6, 0, width * 0.25, height)
        ctx.fillStyle = '#43a047'
        ctx.fillRect(width * 0.85, 0, width * 0.15, height)
      } else if (kind === 'solid-red') {
        ctx.fillStyle = '#ff0000'
        ctx.fillRect(0, 0, width, height)
      }
      const blob = await new Promise<Blob>((resolve) => canvas.toBlob((value) => resolve(value!), 'image/png'))
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let text = ''
      for (const byte of bytes) text += String.fromCharCode(byte)
      return btoa(text)
    },
    { width, height, kind },
  )
  return Buffer.from(base64, 'base64')
}

async function samplePngPixel(page: Page, png: Buffer, x: number, y: number): Promise<number[]> {
  return page.evaluate(
    async ({ base64, x, y }: { base64: string; x: number; y: number }) => {
      const raw = atob(base64)
      const bytes = new Uint8Array(raw.length)
      for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index)
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
      const canvas = document.createElement('canvas')
      canvas.width = bitmap.width
      canvas.height = bitmap.height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(bitmap, 0, 0)
      const data = ctx.getImageData(x, y, 1, 1).data
      bitmap.close()
      return Array.from(data)
    },
    { base64: png.toString('base64'), x, y },
  )
}

function crc32(data: Buffer): number {
  let crc = 0xffffffff
  for (const byte of data) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1
  }
  return (crc ^ 0xffffffff) >>> 0
}

/** Injects a PNG tEXt chunk carrying a marker before IEND to prove re-encoding strips it. */
function pngWithText(png: Buffer, marker: string): Buffer {
  const iend = png.lastIndexOf(Buffer.from('IEND')) - 4
  const type = Buffer.from('tEXt')
  const data = Buffer.from(`Comment\0${marker}`, 'latin1')
  const chunk = Buffer.alloc(12 + data.length)
  chunk.writeUInt32BE(data.length, 0)
  type.copy(chunk, 4)
  data.copy(chunk, 8)
  chunk.writeUInt32BE(crc32(Buffer.concat([type, data])), 8 + data.length)
  return Buffer.concat([png.subarray(0, iend), chunk, png.subarray(iend)])
}

function pngChunkTypes(png: Buffer): string[] {
  const types: string[] = []
  let offset = 8
  while (offset + 12 <= png.length) {
    const length = png.readUInt32BE(offset)
    types.push(png.subarray(offset + 4, offset + 8).toString('ascii'))
    offset += 12 + length
  }
  return types
}

test.describe('B3 image toolkit', () => {
  test('region mosaic masks selected pixels opaquely, preserves outside pixels, strips metadata, and warns about unsafe modes', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/region-mosaic?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgRegionMosaic')
    await expect(page.locator('.toolkit-head h1')).toContainText('Region Mosaic Redactor')
    expect(await page.evaluate(() => window.memejpgRegionMosaic!.v1.capabilities())).toMatchObject({
      ok: true,
      value: { tool: 'region-mosaic', modes: ['solid', 'pixelate', 'blur'], maxRegions: 20 },
    })

    const marker = 'PNGTEXTSECRET-B3-MOSAIC'
    const base = await canvasPng(page, 120, 80, 'mosaic-source')
    const source = pngWithText(base, marker)
    expect(source.includes(marker)).toBe(true)
    await page.getByTestId('mosaic-file-input').setInputFiles({ name: 'sample.png', mimeType: 'image/png', buffer: source })
    await expect(page.getByTestId('mosaic-stage')).toBeVisible()
    await expect
      .poll(async () => page.getByTestId('mosaic-source').evaluate((img: HTMLImageElement) => (img.complete ? img.naturalWidth : 0)))
      .toBe(120)

    // The warning is always visible, including next to the default solid mode.
    const warning = page.locator('.tk-note')
    await expect(warning).toContainText(/only reliable redaction/i)
    await expect(warning).toContainText(/not secure/i)

    // Draw a selection with real pointer events on the preview stage.
    const box = await page.getByTestId('mosaic-stage').boundingBox()
    expect(box).not.toBeNull()
    if (!box) return
    await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.25)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.75, { steps: 6 })
    await page.mouse.up()
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const result = window.memejpgRegionMosaic!.v1.getConfig()
          return result.ok ? ((result.value as { regions?: unknown[] }).regions ?? []).length : -1
        }),
      )
      .toBe(1)
    const configResult = await page.evaluate(() => window.memejpgRegionMosaic!.v1.getConfig())
    expect(configResult.ok).toBe(true)
    if (!configResult.ok) return
    const regions = (configResult.value as { regions: Array<{ x: number; y: number; width: number; height: number }> }).regions
    const region = regions[0]
    expect(region.x).toBeGreaterThan(20)
    expect(region.x + region.width).toBeLessThan(100)
    expect(region.width).toBeGreaterThan(40)
    expect(region.height).toBeGreaterThan(25)

    // Default solid mask through the visible button: opaque black inside, untouched outside.
    await page.getByTestId('mosaic-process').click()
    await expect(page.getByTestId('mosaic-result')).toContainText('sample-redacted.png')
    const solid = await downloadBytes(page, 'mosaic-download', /^sample-redacted\.png$/)
    expect(solid.bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
    expect(solid.bytes.readUInt32BE(16)).toBe(120)
    expect(solid.bytes.readUInt32BE(20)).toBe(80)
    expect(solid.bytes.includes(marker)).toBe(false)
    const chunkTypes = pngChunkTypes(solid.bytes)
    for (const forbidden of ['tEXt', 'eXIf', 'iTXt', 'zTXt']) expect(chunkTypes).not.toContain(forbidden)

    const midX = Math.floor(region.x + region.width / 2)
    const midY = Math.floor(region.y + region.height / 2)
    expect(await samplePngPixel(page, solid.bytes, midX, midY)).toEqual([0, 0, 0, 255])
    expect(await samplePngPixel(page, solid.bytes, region.x, region.y)).toEqual([0, 0, 0, 255])
    expect(await samplePngPixel(page, solid.bytes, region.x + region.width - 1, region.y + region.height - 1)).toEqual([0, 0, 0, 255])
    const expectedAt = (x: number) => (x < 60 ? [229, 57, 53, 255] : [30, 136, 229, 255])
    expect(await samplePngPixel(page, solid.bytes, 0, 0)).toEqual([229, 57, 53, 255])
    expect(await samplePngPixel(page, solid.bytes, 119, 0)).toEqual([30, 136, 229, 255])
    expect(await samplePngPixel(page, solid.bytes, region.x - 1, midY)).toEqual(expectedAt(region.x - 1))
    if (region.x + region.width < 120) {
      expect(await samplePngPixel(page, solid.bytes, region.x + region.width, midY)).toEqual(expectedAt(region.x + region.width))
    }

    // Pixelation is explicitly labelled unsafe and produces a non-source (averaged) block.
    await page.getByTestId('mosaic-mode-pixelate').click()
    await expect(page.getByTestId('mosaic-mode-pixelate')).toHaveAttribute('aria-pressed', 'true')
    await expect(warning).toContainText(/not secure/i)
    expect(
      await page.evaluate(() =>
        window.memejpgRegionMosaic!.v1.configure({
          mode: 'pixelate',
          strength: 8,
          regions: [{ x: 32, y: 16, width: 56, height: 48 }],
        }),
      ),
    ).toMatchObject({ ok: true, value: { config: { mode: 'pixelate', strength: 8 } } })
    await page.getByTestId('mosaic-process').click()
    await expect(page.getByTestId('mosaic-result')).toContainText('sample-redacted.png')
    const pixelated = await downloadBytes(page, 'mosaic-download', /^sample-redacted\.png$/)
    expect(await samplePngPixel(page, pixelated.bytes, 0, 0)).toEqual([229, 57, 53, 255])
    expect(await samplePngPixel(page, pixelated.bytes, 119, 0)).toEqual([30, 136, 229, 255])
    // The block covering x=56..63 crosses the red/blue border at x=60, so it is a blend.
    const blended = await samplePngPixel(page, pixelated.bytes, 58, 24)
    expect(blended[3]).toBe(255)
    expect(blended).not.toEqual([229, 57, 53, 255])
    expect(blended).not.toEqual([30, 136, 229, 255])
    expect(blended).not.toEqual([0, 0, 0, 255])

    await page.getByTestId('mosaic-mode-blur').click()
    await expect
      .poll(async () => {
        const result = await page.evaluate(() => window.memejpgRegionMosaic!.v1.getConfig())
        return result.ok ? (result.value as { mode: string }).mode : ''
      })
      .toBe('blur')

    // Clearing selections disables the button and processing reports MOSAIC-1007.
    await page.getByTestId('mosaic-clear-regions').click()
    await expect(page.getByTestId('mosaic-process')).toBeDisabled()
    const started = await page.evaluate(() => window.memejpgRegionMosaic!.v1.process())
    expect(started.ok).toBe(true)
    if (!started.ok) return
    await expect
      .poll(async () => page.evaluate((jobId) => window.memejpgRegionMosaic!.v1.getJob({ jobId }), started.value.jobId), { timeout: 30_000 })
      .toMatchObject({ ok: true, value: { status: 'failed', failed: 1, failures: [{ code: 'MOSAIC-1007' }] } })
    await expect(page.getByTestId('mosaic-error')).toBeVisible()
  })

  test('palette CSS extracts dominant colours, shows swatches and downloads CSS variables', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/palette-css?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgPaletteCss')
    await expect(page.locator('.toolkit-head h1')).toContainText('Palette to CSS Variables')
    expect(await page.evaluate(() => window.memejpgPaletteCss!.v1.capabilities())).toMatchObject({
      ok: true,
      value: { tool: 'palette-css', output: { formats: ['text/css'] } },
    })

    const source = await canvasPng(page, 100, 20, 'palette-swatches')
    await page.getByTestId('palette-file-input').setInputFiles({ name: 'swatch.png', mimeType: 'image/png', buffer: source })
    await expect(page.getByTestId('palette-file-count')).toContainText('1')
    await expect(page.getByTestId('palette-source')).toBeVisible()

    // Drive the range input like a user would and confirm the config updates.
    await page.evaluate(() => {
      const input = document.querySelector('[data-testid="palette-count"]') as HTMLInputElement
      input.value = '3'
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await expect
      .poll(async () => {
        const result = await page.evaluate(() => window.memejpgPaletteCss!.v1.getConfig())
        return result.ok ? (result.value as { count: number }).count : -1
      })
      .toBe(3)

    await page.getByTestId('palette-process').click()
    await expect(page.getByTestId('palette-swatches')).toBeVisible()
    await expect(page.getByTestId('palette-swatch-0')).toContainText('#e53935')
    await expect(page.getByTestId('palette-swatch-0')).toContainText('oklch(')
    await expect(page.getByTestId('palette-swatch-1')).toContainText('#1e88e5')
    await expect(page.getByTestId('palette-swatch-2')).toContainText('#43a047')
    const cssText = await page.getByTestId('palette-css').evaluate((element) => element.textContent ?? '')
    expect(cssText).toContain(':root {')
    expect(cssText).toContain('--color-1: #e53935;')
    expect(cssText).toContain('--color-1-oklch: oklch(60.8% 0.2090 27.03);')
    expect(cssText).toContain('--color-2: #1e88e5;')
    expect(cssText).toContain('--color-2-oklch: oklch(61.8% 0.1668 250.87);')
    expect(cssText).toContain('--color-3: #43a047;')
    expect(cssText).toContain('--color-3-oklch: oklch(62.9% 0.1543 144.20);')
    expect(cssText.trimEnd().endsWith('}')).toBe(true)

    const downloaded = await downloadBytes(page, 'palette-download-css', /^swatch-palette\.css$/)
    expect(downloaded.bytes.toString('utf8')).toBe(cssText)

    // API job snapshots carry the real colour results and respect a changed count.
    expect(await page.evaluate(() => window.memejpgPaletteCss!.v1.configure({ count: 2 }))).toMatchObject({
      ok: true,
      value: { config: { count: 2 } },
    })
    const started = await page.evaluate(() => window.memejpgPaletteCss!.v1.process())
    expect(started.ok).toBe(true)
    if (!started.ok) return
    await expect
      .poll(async () => page.evaluate((jobId) => window.memejpgPaletteCss!.v1.getJob({ jobId }), started.value.jobId), { timeout: 30_000 })
      .toMatchObject({ ok: true, value: { status: 'succeeded', failed: 0 } })
    const job = await page.evaluate((jobId) => window.memejpgPaletteCss!.v1.getJob({ jobId }), started.value.jobId)
    expect(job.ok).toBe(true)
    if (!job.ok) return
    const result = job.value.results[0] as {
      name: string
      mime: string
      count: number
      colors: Array<{ hex: string; oklch: string; population: number }>
    }
    expect(result).toMatchObject({ name: 'swatch-palette.css', mime: 'text/css', count: 2 })
    expect(result.colors).toHaveLength(2)
    expect(result.colors[0]).toMatchObject({ hex: '#e53935', oklch: 'oklch(60.8% 0.2090 27.03)' })
    expect(result.colors[1].hex).toMatch(/^#[0-9a-f]{6}$/)
    expect(result.colors[1].oklch).toMatch(/^oklch\(/)
    await expect(page.getByTestId('palette-swatch-0')).toContainText('#e53935')
    await expect(page.getByTestId('palette-swatch-1')).toContainText('#')
    await expect(page.getByTestId('palette-swatch-2')).toHaveCount(0)
    await expect(page.getByTestId('palette-css')).toContainText('--color-2-oklch: oklch(')
    await expect(page.getByTestId('palette-css')).not.toContainText('--color-3:')
  })

  test('blurhash encodes the official fixture, renders a decoded preview, downloads text and honours component settings', async ({ page }) => {
    test.setTimeout(120_000)
    await page.goto('/tools/blurhash?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgBlurhash')
    await expect(page.locator('.toolkit-head h1')).toContainText('BlurHash Generator')
    expect(await page.evaluate(() => window.memejpgBlurhash!.v1.getConfig())).toMatchObject({
      ok: true,
      value: { componentX: 4, componentY: 3 },
    })
    expect(await page.evaluate(() => window.memejpgBlurhash!.v1.capabilities())).toMatchObject({
      ok: true,
      value: { tool: 'blurhash', components: { min: 1, max: 9 } },
    })

    const source = await canvasPng(page, 4, 3, 'solid-red')
    await page.getByTestId('blurhash-file-input').setInputFiles({ name: 'red.png', mimeType: 'image/png', buffer: source })
    await expect(page.getByTestId('blurhash-file-count')).toContainText('1')
    await page.getByTestId('blurhash-process').click()
    const expected43 = 'L~TI:j|cfQ|c|c$5fQ$5fQfQfQfQ'
    await expect(page.getByTestId('blurhash-value')).toHaveText(expected43)
    await expect(page.getByTestId('blurhash-result')).toContainText('red-blurhash.txt')

    // Preview is a real PNG decoded from the hash (32x24, red) and rendered in the page.
    const preview = page.getByTestId('blurhash-preview')
    await expect(preview).toBeVisible()
    await expect.poll(async () => preview.evaluate((img: HTMLImageElement) => (img.complete ? img.naturalWidth : 0))).toBe(32)
    expect(await preview.evaluate((img: HTMLImageElement) => img.naturalHeight)).toBe(24)
    const previewPixels = await preview.evaluate((img: HTMLImageElement) => {
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0)
      return {
        topLeft: Array.from(ctx.getImageData(0, 0, 1, 1).data),
        center: Array.from(ctx.getImageData(16, 12, 1, 1).data),
      }
    })
    expect(previewPixels.topLeft).toEqual([255, 0, 0, 255])
    expect(previewPixels.center).toEqual([255, 0, 0, 255])

    const downloaded = await downloadBytes(page, 'blurhash-download-txt', /^red-blurhash\.txt$/)
    expect(downloaded.bytes.toString('utf8')).toBe(expected43)

    // Component inputs drive a new hash with the official 2x2 reference output.
    await page.getByTestId('blurhash-x').fill('2')
    await page.getByTestId('blurhash-y').fill('2')
    await expect
      .poll(async () => {
        const result = await page.evaluate(() => window.memejpgBlurhash!.v1.getConfig())
        if (!result.ok) return ''
        const config = result.value as { componentX: number; componentY: number }
        return `${config.componentX}x${config.componentY}`
      })
      .toBe('2x2')
    await page.getByTestId('blurhash-process').click()
    const expected22 = 'A~TI:j|c|c$5'
    await expect(page.getByTestId('blurhash-value')).toHaveText(expected22)
    await expect(page.getByTestId('blurhash-result')).toContainText('red-blurhash.txt')
    const downloaded22 = await downloadBytes(page, 'blurhash-download-txt', /^red-blurhash\.txt$/)
    expect(downloaded22.bytes.toString('utf8')).toBe(expected22)
    await expect.poll(async () => preview.evaluate((img: HTMLImageElement) => (img.complete ? img.naturalWidth : 0))).toBe(32)

    // Out-of-range values are clamped and reported as warnings.
    expect(await page.evaluate(() => window.memejpgBlurhash!.v1.configure({ componentX: 99 }))).toMatchObject({
      ok: true,
      value: { config: { componentX: 9 }, warnings: [{ field: 'componentX', reason: 'clamped-1-9' }] },
    })
  })

  test('palette preview creates on accept and revokes on replace, reject, clear and unmount', async ({ page }) => {
    test.setTimeout(120_000)
    await page.addInitScript(() => {
      const audit = { created: [] as string[], revoked: [] as string[] }
      const create = URL.createObjectURL.bind(URL)
      const revoke = URL.revokeObjectURL.bind(URL)
      URL.createObjectURL = (blob: Blob) => {
        const url = create(blob)
        audit.created.push(url)
        return url
      }
      URL.revokeObjectURL = (url: string) => {
        audit.revoked.push(url)
        revoke(url)
      }
      ;(window as unknown as { __urlAudit: typeof audit }).__urlAudit = audit
    })
    const audit = () =>
      page.evaluate(() => (window as unknown as { __urlAudit: { created: string[]; revoked: string[] } }).__urlAudit)
    await page.goto('/tools/palette-css?lang=en', { waitUntil: 'domcontentloaded' })
    await waitForApi(page, 'memejpgPaletteCss')
    const input = page.getByTestId('palette-file-input')
    const source = page.getByTestId('palette-source')
    const first = await canvasPng(page, 4, 4, 'solid-red')
    const second = await canvasPng(page, 4, 4, 'palette-swatches')

    await input.setInputFiles({ name: 'first.png', mimeType: 'image/png', buffer: first })
    await expect(source).toBeVisible()
    const firstUrl = await source.getAttribute('src')
    expect(firstUrl).toMatch(/^blob:/)
    expect(await audit()).toMatchObject({ created: [firstUrl], revoked: [] })

    await input.setInputFiles({ name: 'second.png', mimeType: 'image/png', buffer: second })
    await expect(source).toBeVisible()
    await expect.poll(async () => source.getAttribute('src')).not.toBe(firstUrl)
    const secondUrl = await source.getAttribute('src')
    expect(secondUrl).toMatch(/^blob:/)
    expect((await audit()).revoked).toContain(firstUrl)

    // Legacy rejection semantics: previous accepted entry/source is cleared,
    // the invalid pick is reported, and no new preview URL is created.
    await input.setInputFiles({ name: 'bad.txt', mimeType: 'text/plain', buffer: Buffer.from('not an image') })
    await expect(source).toHaveCount(0)
    await expect(page.getByTestId('palette-file-count')).toHaveCount(0)
    await expect(page.locator('.tk-error')).toBeVisible()
    let current = await audit()
    expect(current.created).toHaveLength(2)
    expect(current.revoked).toContain(secondUrl)

    await input.setInputFiles({ name: 'third.png', mimeType: 'image/png', buffer: second })
    await expect(source).toBeVisible()
    const thirdUrl = await source.getAttribute('src')
    expect(thirdUrl).not.toBe(firstUrl)
    expect(thirdUrl).not.toBe(secondUrl)
    await page.getByTestId('palette-clear-files').click()
    await expect(source).toHaveCount(0)
    await expect.poll(async () => (await audit()).revoked).toContain(thirdUrl)

    await input.setInputFiles({ name: 'fourth.png', mimeType: 'image/png', buffer: first })
    await expect(source).toBeVisible()
    const fourthUrl = await source.getAttribute('src')
    // SPA navigation unmounts the tool view and must revoke the last source URL.
    await page.locator('header.v-app-bar a[href="/"]').first().click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await expect.poll(async () => (await audit()).revoked).toContain(fourthUrl)
    current = await audit()
    expect(current.created).toEqual([firstUrl, secondUrl, thirdUrl, fourthUrl])
    expect(current.revoked).toEqual(expect.arrayContaining([firstUrl, secondUrl, thirdUrl, fourthUrl]))
  })

  test('B3 tool pages expose versioned APIs, canonical/JSON-LD, sitemap hreflang, tool cards, docs and automation dialogs', async ({ page }) => {
    test.setTimeout(120_000)
    const routes = [
      ['region-mosaic', 'Region Mosaic Redactor', 'memejpgRegionMosaic', 'mosaic', 'MOSAIC'],
      ['palette-css', 'Palette to CSS Variables', 'memejpgPaletteCss', 'palette', 'PALETTE'],
      ['blurhash', 'BlurHash Generator', 'memejpgBlurhash', 'blurhash', 'BLUR'],
    ] as const
    for (const [slug, title, namespace, prefix, codePrefix] of routes) {
      await page.goto(`/tools/${slug}?lang=en`, { waitUntil: 'domcontentloaded' })
      await waitForApi(page, namespace)
      await expect(page.locator('.toolkit-head h1')).toContainText(title)
      expect(await page.getAttribute('link[rel="canonical"]', 'href')).toBe(`https://memejpg.com/tools/${slug}?lang=en`)
      expect(await page.title()).toContain(title)
      const jsonLd = await page.evaluate(() => JSON.parse(document.querySelector('script[type="application/ld+json"]')?.textContent ?? '{}'))
      expect(jsonLd).toMatchObject({ '@type': 'SoftwareApplication', url: `https://memejpg.com/tools/${slug}` })
      expect(
        await page.evaluate((name) => {
          const api = (window as unknown as Record<string, { v1: { configure(x: unknown): unknown; getJob(x: unknown): unknown } }>)[name].v1
          return { configure: api.configure('bad'), job: api.getJob({}) }
        }, namespace),
      ).toMatchObject({
        configure: { ok: false, error: { code: `${codePrefix}-1001` } },
        job: { ok: false, error: { code: `${codePrefix}-1001` } },
      })
      expect(
        await page.evaluate((name) => (window as unknown as Record<string, { v1: { process(): Promise<unknown> } }>)[name].v1.process(), namespace),
      ).toMatchObject({ ok: false, error: { code: `${codePrefix}-1006` } })
      await page.getByTestId(`${prefix}-automation-open`).click()
      await expect(page.getByTestId(`${prefix}-api-dialog`)).toBeVisible()
      await expect(page.getByTestId(`${prefix}-api-example`)).toContainText(`${namespace}.v1`)
    }

    await page.goto('/tools?lang=en', { waitUntil: 'domcontentloaded' })
    for (const title of ['Region Mosaic Redactor', 'Palette to CSS Variables', 'BlurHash Generator']) {
      await expect(page.getByRole('link', { name: new RegExp(title, 'i') }).first()).toBeVisible()
    }
    await page.goto('/docs?lang=en', { waitUntil: 'domcontentloaded' })
    for (const slug of ['region-mosaic', 'palette-css', 'blurhash']) {
      await expect(page.getByTestId(`docs-guide-${slug}`)).toBeVisible()
    }

    for (const [slug] of routes) {
      const response = await page.request.get('/sitemap.xml')
      expect(response.status()).toBe(200)
      const sitemap = await response.text()
      expect(sitemap).toContain(`<loc>https://memejpg.com/tools/${slug}</loc>`)
      for (const locale of ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de']) {
        expect(sitemap).toContain(`hreflang="${locale}" href="https://memejpg.com/tools/${slug}?lang=${locale}"`)
      }
    }
  })

  test('B3 tools render translated UI in all eight locales and fit a 390px mobile viewport', async ({ page }) => {
    test.setTimeout(180_000)
    const locales = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de'] as const
    const expectedLang: Record<(typeof locales)[number], string> = {
      en: 'en',
      zh: 'zh-CN',
      ja: 'ja',
      es: 'es',
      nl: 'nl',
      ko: 'ko',
      fr: 'fr',
      de: 'de',
    }
    const routes = [
      ['region-mosaic', 'memejpgRegionMosaic'],
      ['palette-css', 'memejpgPaletteCss'],
      ['blurhash', 'memejpgBlurhash'],
    ] as const
    for (const locale of locales) {
      for (const [slug, namespace] of routes) {
        await page.goto(`/tools/${slug}?lang=${locale}`, { waitUntil: 'domcontentloaded' })
        await waitForApi(page, namespace)
        await expect(page.locator('.toolkit-head h1')).not.toBeEmpty()
        await expect(page.locator('.toolkit-head h1')).not.toContainText('tools.')
        await expect(page.locator('.toolkit-head p')).not.toContainText('tools.')
        expect(await page.evaluate(() => document.documentElement.lang)).toBe(expectedLang[locale])
        if (slug === 'region-mosaic') await expect(page.locator('.tk-note')).not.toContainText('mosaic.')
      }
    }
    await page.goto('/tools/region-mosaic?lang=zh', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.toolkit-head h1')).toHaveText('图片选区打码')
    await expect(page.locator('.tk-note')).toContainText('马赛克和模糊不等于安全脱敏')

    await page.setViewportSize({ width: 390, height: 844 })
    for (const [slug] of routes) {
      await page.goto(`/tools/${slug}?lang=en`, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('.toolkit-head h1')).toBeVisible()
      const width = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }))
      expect(width.scroll, `${slug} overflows a 390px viewport`).toBeLessThanOrEqual(width.client + 1)
    }
  })
})
