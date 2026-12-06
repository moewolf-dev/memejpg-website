import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '../helpers/test'

/**
 * Product enhancement: replace the image in a single slot.
 *
 * The planner decides where each image goes; an override pins one slot to one
 * candidate and leaves the rest of the composition alone — no need to re-run the whole
 * layout with a new seed.
 */

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)


/** Hashes the preview bytes; blob URLs change on every render, so URLs cannot be compared. */
async function previewHash(page: import('@playwright/test').Page): Promise<string> {
  return await page.evaluate(async () => {
    const image = document.querySelector('[data-testid="collage-preview"]') as HTMLImageElement | null
    if (!image) return ''
    const buffer = await (await fetch(image.src)).arrayBuffer()
    const digest = await crypto.subtle.digest('SHA-256', buffer)
    return [...new Uint8Array(digest)]
      .slice(0, 8)
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')
  })
}

async function openTool(page: import('@playwright/test').Page) {
  await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('collage-drop-zone')).toBeVisible()
}

test.describe('slot replacement', () => {
  test('pins a different image to one slot', async ({ page }) => {
    await openTool(page)
    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('solid-green-48x64.png'),
      fixture('solid-blue-64x64.png'),
    ])
    await expect(page.getByText('3 images ready')).toBeVisible()

    // Four slots (free grid with three images places three) — wait for the preview.
    await expect(page.getByTestId('collage-preview')).toBeVisible()
    const slot = page.getByTestId('collage-slot-0')
    await expect(slot).toHaveCount(1)

    const before = await previewHash(page)

    await slot.click()
    const menu = page.getByTestId('collage-slot-menu')
    await expect(menu).toBeVisible()

    // The menu marks the candidate currently in the slot; pick a different one.
    const choices = menu.locator('[data-testid^="collage-slot-choice-"]')
    await expect(choices.first()).toBeVisible()
    const count = await choices.count()
    expect(count).toBeGreaterThan(1)
    const target = await page.evaluate(() => {
      const items = [...document.querySelectorAll('[data-testid^="collage-slot-choice-"]')]
      const other = items.find((item) => item.getAttribute('data-current') !== 'true')
      return other?.getAttribute('data-testid') ?? null
    })
    expect(target).toBeTruthy()
    await page.getByTestId(target!).click()

    // The preview re-renders with the pinned image.
    await expect.poll(async () => previewHash(page), { timeout: 20_000 }).not.toBe(before)
  })

  test('an override changes the exported bytes', async ({ page }) => {
    await openTool(page)
    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('solid-green-48x64.png'),
      fixture('solid-blue-64x64.png'),
    ])
    await expect(page.getByText('3 images ready')).toBeVisible()
    await expect(page.getByTestId('collage-slot-0')).toHaveCount(1)

    const generateAndHash = async () => {
      await page.getByTestId('collage-generate').click()
      await expect(page.getByTestId('collage-task-stage')).toContainText('Done', { timeout: 120_000 })
      const source = await page.getByTestId('collage-preview').evaluate((element) => (element as HTMLImageElement).src)
      return await page.evaluate(async (url) => {
        const buffer = await (await fetch(url)).arrayBuffer()
        const digest = await crypto.subtle.digest('SHA-256', buffer)
        return [...new Uint8Array(digest)].slice(0, 8).map((byte) => byte.toString(16).padStart(2, '0')).join('')
      }, source)
    }

    const automatic = await generateAndHash()

    const slot = page.getByTestId('collage-slot-0')
    await slot.click()
    await expect(page.getByTestId('collage-slot-menu')).toBeVisible()
    const target = await page.evaluate(() => {
      const items = [...document.querySelectorAll('[data-testid^="collage-slot-choice-"]')]
      return items.find((item) => item.getAttribute('data-current') !== 'true')?.getAttribute('data-testid') ?? null
    })
    expect(target).toBeTruthy()
    await page.getByTestId(target!).click()
    await page.waitForTimeout(500)

    const pinned = await generateAndHash()
    expect(pinned).not.toBe(automatic)
  })

  test('the override can be cleared again', async ({ page }) => {
    await openTool(page)
    await page.getByTestId('collage-file-input').setInputFiles([
      fixture('solid-red-64x48.png'),
      fixture('solid-green-48x64.png'),
    ])
    await expect(page.getByText('2 images ready')).toBeVisible()
    await expect(page.getByTestId('collage-slot-0')).toHaveCount(1)

    const automaticHash = await previewHash(page)

    await page.getByTestId('collage-slot-0').click()
    await expect(page.getByTestId('collage-slot-menu')).toBeVisible()
    const target = await page.evaluate(() => {
      const items = [...document.querySelectorAll('[data-testid^="collage-slot-choice-"]')]
      return items.find((item) => item.getAttribute('data-current') !== 'true')?.getAttribute('data-testid') ?? null
    })
    expect(target).toBeTruthy()
    await page.getByTestId(target!).click()

    // Pinned: the preview no longer matches the automatic composition.
    await expect.poll(async () => previewHash(page), { timeout: 20_000 }).not.toBe(automaticHash)

    // Clearing restores the automatic composition.
    await expect(page.getByTestId('collage-slot-menu')).toBeHidden({ timeout: 15_000 })
    await page.getByTestId('collage-slot-0').click()
    await expect(page.getByTestId('collage-slot-menu')).toBeVisible()
    const reset = page.getByTestId('collage-slot-reset')
    await expect(reset).toBeVisible()
    await expect(reset).toBeEnabled()
    await page.waitForTimeout(400)
    await reset.click({ timeout: 15_000 })

    await expect.poll(async () => previewHash(page), { timeout: 20_000 }).toBe(automaticHash)
  })
})
