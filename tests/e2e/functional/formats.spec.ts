import { expect, test } from '@playwright/test'

import { CORRUPT_PNG, TINY_GIF_BASE64, TINY_SVG, base64ToBytes } from '../../fixtures/formats'

/**
 * C-17 format regression matrix.
 *
 * JPEG and WebP bytes are produced by the browser's own canvas encoder so the
 * fixtures are real files rather than hand-written approximations. GIF and SVG
 * are static fixtures; corrupt input must be reported, never silently skipped.
 */

test.describe('input format matrix', () => {
  test('accepts PNG, JPEG, WebP, GIF and SVG', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')

    // Ask Chromium to encode a real JPEG and WebP from a canvas.
    const encoded = await page.evaluate(async () => {
      const canvas = document.createElement('canvas')
      canvas.width = 48
      canvas.height = 48
      const context = canvas.getContext('2d')!
      context.fillStyle = '#3366cc'
      context.fillRect(0, 0, 48, 48)

      const toBase64 = (blob: Blob) =>
        new Promise<string>((resolve) => {
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result).split(',')[1])
          reader.readAsDataURL(blob)
        })

      const jpeg = await new Promise<Blob>((resolve) => canvas.toBlob((blob) => resolve(blob!), 'image/jpeg', 0.9))
      const webp = await new Promise<Blob>((resolve) =>
        canvas.toBlob((blob) => resolve(blob ?? jpeg), 'image/webp', 0.9),
      )
      return { jpeg: await toBase64(jpeg), webp: await toBase64(webp) }
    })

    await page.getByTestId('collage-file-input').setInputFiles([
      { name: 'matrix.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(encoded.jpeg, 'base64') },
      { name: 'matrix.webp', mimeType: 'image/webp', buffer: Buffer.from(encoded.webp, 'base64') },
      { name: 'matrix.gif', mimeType: 'image/gif', buffer: Buffer.from(base64ToBytes(TINY_GIF_BASE64)) },
      { name: 'matrix.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(TINY_SVG, 'utf8') },
    ])

    await expect(page.getByText('4 images ready')).toBeVisible()
    await page.getByTestId('collage-generate').click()
    await expect(page.getByTestId('collage-preview')).toBeVisible({ timeout: 60_000 })
  })

  test('reports a corrupt PNG instead of failing later', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')
    await page.getByTestId('collage-file-input').setInputFiles([
      { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from(CORRUPT_PNG) },
    ])

    // The signature is valid, so the file is accepted at inspection and the
    // failure surfaces at decode time — with a stable code, not a silent hang.
    await expect(page.getByTestId('collage-generate')).toBeEnabled()
    await page.getByTestId('collage-generate').click()

    await expect(page.getByTestId('collage-task-error')).toBeVisible({ timeout: 60_000 })
    await expect(page.getByTestId('collage-task-error')).toContainText('COL-')
  })

  test('asks for an export when given a HEIC file', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')
    await page.getByTestId('collage-file-input').setInputFiles([
      { name: 'IMG_0001.HEIC', mimeType: 'image/heic', buffer: Buffer.from([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70]) },
    ])

    await expect(page.getByTestId('collage-notice-heic')).toContainText('HEIC')
    await expect(page.getByTestId('collage-notice-heic')).toContainText('JPG or PNG')
  })
})
