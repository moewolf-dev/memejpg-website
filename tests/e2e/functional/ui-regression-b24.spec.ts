import type { Page } from '@playwright/test'

import { expect, test } from '../helpers/test'

const VIEWPORTS = [
  ['desktop', { width: 1280, height: 800 }],
  ['mobile', { width: 390, height: 844 }],
] as const

async function expectHeaderPinnedToViewport(page: Page): Promise<void> {
  const header = page.locator('header.v-app-bar')
  await expect(header).toBeVisible()
  // Wait for stylesheets/layout in one explicit state: fixed/no-filter and pinned geometry must hold together.
  await expect
    .poll(async () => {
      const state = await page.evaluate(() => {
        const el = document.querySelector('header.v-app-bar') as HTMLElement | null
        if (!el) return 'missing-header'
        const style = getComputedStyle(el)
        const rect = el.getBoundingClientRect()
        const ok =
          style.position === 'fixed' &&
          style.filter === 'none' &&
          Math.abs(rect.left) <= 1 &&
          Math.abs(rect.top) <= 1 &&
          Math.abs(rect.width - window.innerWidth) <= 1
        return ok ? 'ok' : JSON.stringify({ position: style.position, filter: style.filter, x: rect.left, y: rect.top, width: rect.width, innerWidth: window.innerWidth })
      })
      return state
    })
    .toBe('ok')
  const box = await header.boundingBox()
  expect(box).not.toBeNull()
  if (!box) return
  const metrics = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    position: getComputedStyle(document.querySelector('header.v-app-bar') as HTMLElement).position,
    filter: getComputedStyle(document.querySelector('header.v-app-bar') as HTMLElement).filter,
  }))
  expect(Math.abs(box.x)).toBeLessThanOrEqual(1)
  expect(Math.abs(box.y)).toBeLessThanOrEqual(1)
  expect(Math.abs(box.width - metrics.innerWidth)).toBeLessThanOrEqual(1)
  expect(metrics.position).toBe('fixed')
  expect(metrics.filter).toBe('none')
}

for (const [viewLabel, viewport] of VIEWPORTS) {
  test(`legacy UI direct entry keeps the global header pinned and Downloads/Pricing styles isolated (${viewLabel})`, async ({ page }) => {
    test.setTimeout(150_000)
    await page.setViewportSize(viewport)

    for (const path of ['/', '/download', '/pricing', '/tools/exif-cleaner?lang=en']) {
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      await expectHeaderPinnedToViewport(page)

      if (path === '/download') {
        const shadow = page.locator('.mj-dl1')
        await expect(shadow).toHaveCount(1)
        const styles = await shadow.evaluate((el) => {
          const computed = getComputedStyle(el)
          return {
            position: computed.position,
            width: computed.width,
            height: computed.height,
            filter: computed.filter,
            backgroundImage: computed.backgroundImage,
            transform: computed.transform,
          }
        })
        expect(styles.position).toBe('absolute')
        expect(styles.width).toBe('120px')
        expect(styles.height).toBe('120px')
        expect(styles.filter).toBe('blur(20px)')
        expect(styles.backgroundImage).toContain('radial-gradient')
        expect(styles.transform).not.toBe('none')
      }

      if (path === '/pricing') {
        const plans = page.locator('.mj-pr1')
        const price = page.locator('.mj-pr2')
        await expect(plans).toHaveCount(1)
        await expect(price).toHaveCount(1)
        const layout = await page.evaluate(() => {
          const plansEl = document.querySelector('.mj-pr1') as HTMLElement
          const priceEl = document.querySelector('.mj-pr2') as HTMLElement
          const plansStyle = getComputedStyle(plansEl)
          const priceStyle = getComputedStyle(priceEl)
          return {
            plansGap: plansStyle.columnGap,
            plansHeight: plansEl.getBoundingClientRect().height,
            priceGap: priceStyle.columnGap,
          }
        })
        expect(layout.plansGap).toBe('16px')
        expect(layout.plansHeight).toBeGreaterThan(70)
        expect(layout.priceGap).toBe('10px')
      }

      if (path.startsWith('/tools/exif-cleaner')) {
        const dropzone = page.getByTestId('exif-drop-zone')
        await expect(dropzone).toBeVisible()
        const chooseButton = dropzone.locator('button.tk-btn-primary')
        await expect(chooseButton).toBeVisible()
        await expect(chooseButton).toBeEnabled()
        const input = page.getByTestId('exif-file-input')
        await expect(input).toBeAttached()
        expect(
          await input.evaluate((el) => {
            const fileInput = el as HTMLInputElement
            return {
              tag: fileInput.tagName,
              type: fileInput.type,
              disabled: fileInput.disabled,
              accept: fileInput.accept,
              multiple: fileInput.multiple,
            }
          }),
        ).toEqual({
          tag: 'INPUT',
          type: 'file',
          disabled: false,
          accept: 'image/jpeg,.jpg,.jpeg',
          multiple: true,
        })
        await expect
          .poll(async () => page.locator('.toolkit-grid').evaluate((el) => getComputedStyle(el).marginTop))
          .toBe('18px')
      }
    }
  })
}
