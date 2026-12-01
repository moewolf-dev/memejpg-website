import type { Page } from '@playwright/test'

/**
 * Captures clipboard writes without Playwright permissions.
 *
 * Firefox has no `clipboard-read` permission and WebKit's clipboard rules differ,
 * so granting is Chromium-only. Stubbing `navigator.clipboard.writeText` lets the
 * same assertion run everywhere: it proves our code called writeText with the
 * expected string, which is what the product is responsible for.
 */
export async function captureClipboard(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const scope = window as unknown as { __clipboardWrites?: string[] }
    scope.__clipboardWrites = []
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          scope.__clipboardWrites?.push(text)
        },
      },
    })
  })
}

/** Returns every string written to the clipboard, newest last. */
export async function clipboardWrites(page: Page): Promise<string[]> {
  return await page.evaluate(() => (window as unknown as { __clipboardWrites?: string[] }).__clipboardWrites ?? [])
}
