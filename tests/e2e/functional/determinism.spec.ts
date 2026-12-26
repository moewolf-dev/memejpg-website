import { createHash } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { test, expect } from '../helpers/test'

/**
 * K-40 / L2 determinism: the same browser, the same version and the same render
 * path must produce byte-identical output for the same configuration.
 *
 * Cross-browser bytes are *not* compared — that is L3 and intentionally allowed to
 * differ (see D-15). A failure here is a product defect, not a flake: it means the
 * renderer consumed hidden state (time, random, device pixel ratio).
 */

const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../fixtures/images/standard')
const fixture = (name: string) => path.join(FIXTURES, name)

const FORMATS = [
  { label: 'PNG', option: 'PNG' },
  { label: 'JPEG', option: 'JPEG' },
  { label: 'WebP', option: 'WebP' },
]

function sha256(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex')
}

/** Finds the first differing byte so a failure says where to look. */
function firstDifference(a: Buffer, b: Buffer): number {
  const limit = Math.min(a.length, b.length)
  for (let index = 0; index < limit; index += 1) {
    if (a[index] !== b[index]) return index
  }
  return a.length === b.length ? -1 : limit
}

test.describe('byte-level determinism (L2)', () => {
  for (const format of FORMATS) {
    test(`${format.label} output is byte-identical across two runs`, async ({ page }) => {
      await page.goto('/tools/batch-image-collage')
      await page.getByTestId('collage-file-input').setInputFiles([
        fixture('solid-red-64x48.png'),
        fixture('solid-green-48x64.png'),
        fixture('solid-blue-64x64.png'),
      ])
      await expect(page.getByText('3 images ready')).toBeVisible()

      // A fixed layout and format; the seed comes from the (unchanged) config.
      await page.getByTestId('collage-layout-select').click()
      await page.getByRole('option', { name: 'Nine grid' }).click()
      // The UI only offers formats the platform can actually encode. If a format is
      // missing, assert that the capability report agrees — otherwise it is a bug, not
      // a platform limitation (a skip here used to hide exactly that).
      const chosen = await chooseFormat(page, format.option)
      if (!chosen) {
        const encodable = await page.evaluate((label) => {
          const caps = window.memejpgBatchCollage!.v1.capabilities()
          if (!caps.ok) return null
          const mimes = (caps.value as unknown as { output: { mimes: string[] } }).output.mimes
          return mimes.includes(`image/${label.toLowerCase()}`)
        }, format.label)
        expect(encodable, `${format.label} is missing from the menu but reported as encodable`).toBe(false)
        return
      }

      const first = await generateAndReadBytes(page)
      const second = await generateAndReadBytes(page)

      expect(first.length).toBeGreaterThan(1000)
      expect(first.length, 'two runs produced different sizes').toBe(second.length)

      const difference = firstDifference(first, second)
      expect(
        difference,
        difference === -1
          ? ''
          : `bytes differ at offset ${difference} (sha256 ${sha256(first).slice(0, 12)} vs ${sha256(second).slice(0, 12)})`,
      ).toBe(-1)
    })
  }
})

/**
 * Selects an output format from the Vuetify menu.
 *
 * A previous menu may still be closing, so Escape first and wait for the specific
 * option instead of counting options (which raced on Firefox).
 */
async function chooseFormat(page: import('@playwright/test').Page, label: string): Promise<boolean> {
  // Scope strictly to the real output format select overlay. The app navigation
  // drawers also expose role=listbox, so an unscoped page.getByRole('listbox')
  // matches the wrong elements and never reaches the format options.
  const select = page.getByTestId('collage-format')
  const menu = page.locator('.v-select__content [role="listbox"]')
  if (await menu.isVisible()) {
    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()
  }

  await select.getByRole('combobox').click()
  // Wait for the menu itself: counting options immediately after the click raced the
  // open animation and made every format look unsupported.
  await expect(menu).toBeVisible()
  const option = menu.getByRole('option', { name: label, exact: true })
  if ((await option.count()) === 0) {
    // allow-silent: the caller decides what to do when this platform cannot encode it.
    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()
    return false
  }

  await option.click()
  await expect(select).toContainText(label)
  return true
}

/**
 * Reads the encoded output straight from the preview blob.
 *
 * Downloads are engine-specific (Firefox does not always emit a `download` event
 * for a programmatic anchor click), while the preview object URL always points at
 * the bytes the encoder produced — the same bytes the download would save.
 */
async function generateAndReadBytes(page: import('@playwright/test').Page): Promise<Buffer> {
  await page.getByTestId('collage-generate').click()
  await expect(page.getByTestId('collage-task-stage')).toContainText('Done', { timeout: 60_000 })
  await expect(page.getByTestId('collage-preview')).toBeVisible()

  const base64 = await page.evaluate(async () => {
    const image = document.querySelector('[data-testid="collage-preview"]') as HTMLImageElement | null
    if (!image) return ''
    const response = await fetch(image.src)
    const buffer = await response.arrayBuffer()
    const bytes = new Uint8Array(buffer)
    let binary = ''
    const chunk = 0x8000
    for (let index = 0; index < bytes.length; index += chunk) {
      binary += String.fromCharCode(...bytes.subarray(index, index + chunk))
    }
    return btoa(binary)
  })

  expect(base64.length).toBeGreaterThan(0)
  return Buffer.from(base64, 'base64')
}
