import { expect, type Page } from '@playwright/test'

/**
 * Selects an option from a Vuetify menu.
 *
 * Menus open asynchronously and a previous menu may still be animating closed, so
 * clicking an option immediately after opening the select is racy under load (it
 * passed alone and failed in a full run). This helper waits for the specific option
 * and verifies the select now shows it.
 */
export async function chooseOption(page: Page, selectTestId: string, optionName: string | RegExp): Promise<void> {
  const select = page.getByTestId(selectTestId)

  // Close anything already open so the click cannot be swallowed by a closing menu.
  await page.keyboard.press('Escape').catch(() => undefined)
  await select.click()

  const option = page.getByRole('option', { name: optionName })
  await expect(option).toBeVisible({ timeout: 10_000 })
  await option.click()

  const label = typeof optionName === 'string' ? optionName : null
  if (label) await expect(select).toContainText(label)
}
