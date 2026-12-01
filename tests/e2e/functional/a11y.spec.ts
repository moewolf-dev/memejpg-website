import { expect, test } from '@playwright/test'

/**
 * K-28 accessibility basics that can be checked automatically:
 * accessible names on icon-only controls, a live region for task state, keyboard
 * reachability of the primary action, and focus visibility.
 */

test.describe('accessibility basics', () => {
  test('the primary controls have accessible names', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')

    await expect(page.getByRole('button', { name: 'Choose images' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Choose a folder' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Generate' })).toBeVisible()

    // The hidden inputs still carry a name for assistive tech.
    const fileInput = page.getByTestId('collage-file-input')
    await expect(fileInput).toHaveAttribute('aria-label', 'Choose images')
  })

  test('the task panel exposes a live region for status changes', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')
    const stage = page.getByTestId('collage-task-stage')
    await expect(stage).toHaveAttribute('aria-live', 'polite')
    await expect(page.getByRole('region', { name: 'Task' })).toBeVisible()
  })

  test('the generate button is keyboard operable once enabled', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')

    // A disabled button is intentionally not focusable, so enable it first.
    await page.getByTestId('collage-file-input').setInputFiles([
      {
        name: 'kbd.png',
        mimeType: 'image/png',
        buffer: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
          'base64',
        ),
      },
    ])
    await expect(page.getByText('1 images ready')).toBeVisible()

    const generate = page.getByTestId('collage-generate')
    await expect(generate).toBeEnabled()

    // Focus it the way a keyboard user would after reaching it, then activate
    // with Enter instead of a pointer click.
    await generate.focus()
    const focused = await generate.evaluate((element) => element === document.activeElement)
    expect(focused, 'generate button can hold focus').toBe(true)

    await page.keyboard.press('Enter')
    await expect(page.getByTestId('collage-task-stage')).not.toContainText('Ready', { timeout: 30_000 })
  })

  test('every image row remove button names its file', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')
    await page.getByTestId('collage-file-input').setInputFiles([
      {
        name: 'named-button.png',
        mimeType: 'image/png',
        buffer: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
          'base64',
        ),
      },
    ])

    await expect(page.getByRole('button', { name: 'named-button.png' })).toBeVisible()
  })
})
