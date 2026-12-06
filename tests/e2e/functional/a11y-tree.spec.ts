import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '../helpers/test'

/**
 * J-08: the tool must be operable through the accessibility tree alone, so an AI
 * tool (or a screen-reader user) never depends on CSS selectors.
 *
 * `getByRole(name)` uses Playwright's own accessible-name computation, so this is a
 * real name check rather than "does aria-label exist".
 */

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)

const ROLES = ['button', 'textbox', 'combobox', 'checkbox', 'link'] as const

test.describe('accessibility tree (J-08)', () => {
  test('every interactive control on the tool has an accessible name', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('collage-file-input')).toBeAttached()
    // Async sections (panel, FAQ) mount after the input; wait for them so the snapshot
    // is taken against a settled tree.
    await expect(page.getByTestId('collage-task-panel')).toBeVisible()
    await expect(page.getByTestId('collage-faq')).toBeVisible()

    // One atomic snapshot of the accessibility tree: counting twice via getByRole can
    // race a late-rendering section (that produced a negative "unnamed" count).
    const snapshot = await page.locator('body').ariaSnapshot()
    const interactive = /^\s*- (button|textbox|combobox|checkbox|link|spinbutton|switch|searchbox)(?<rest>.*)$/
    const unnamed: string[] = []
    let seen = 0
    for (const line of snapshot.split('\n')) {
      const match = interactive.exec(line)
      if (!match) continue
      seen += 1
      // A named control looks like: - button "Choose images":
      if (!/^\s*"[^"]+"/.test(match.groups?.rest ?? '')) unnamed.push(line.trim())
    }
    expect(seen, 'no interactive controls found in the accessibility tree').toBeGreaterThan(10)
    expect(unnamed, `${unnamed.length} of ${seen} controls have no accessible name`).toEqual([])
  })

  test('the core flow works with roles and names only', async ({ page }) => {
    await page.goto('/tools/batch-image-collage', { waitUntil: 'domcontentloaded' })

    // Upload through the labelled file input.
    await page.getByLabel(/choose images/i).setInputFiles([fixture('solid-red-64x48.png'), fixture('solid-green-48x64.png')])
    await expect(page.getByText('2 images ready')).toBeVisible()

    // Choose a layout through the combobox, addressed by its accessible name.
    await page.getByRole('combobox', { name: /layout/i }).click()
    await page.getByRole('option', { name: /wave/i }).click()

    // Generate through the primary button.
    await page.getByRole('button', { name: /generate/i }).click()
    await expect(page.getByTestId('collage-task-stage')).toContainText('Done', { timeout: 120_000 })

    // The result is reachable by name too.
    await expect(page.getByRole('button', { name: /download/i }).first()).toBeEnabled()
  })

  test('URL state is honoured: ?lang=zh switches the document language', async ({ page }) => {
    await page.goto('/tools/batch-image-collage?lang=zh', { waitUntil: 'domcontentloaded' })
    // The app maps `zh` to `zh-CN`; the value must not depend on which code path
    // wrote it last (that used to differ between browsers).
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
    await expect(page.getByRole('button', { name: /生成/ }).first()).toBeVisible()
  })
})
