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

test.describe('motion and contrast (K-28)', () => {
  test('honours reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/tools/batch-image-collage')
    await expect(page.getByTestId('collage-file-input')).toBeAttached()

    // The global rule must actually win over component transitions.
    const durations = await page.evaluate(() => {
      const button = document.querySelector('[data-testid="collage-generate"]') as HTMLElement | null
      if (!button) return null
      const style = getComputedStyle(button)
      return {
        transition: Number.parseFloat(style.transitionDuration) || 0,
        animation: Number.parseFloat(style.animationDuration) || 0,
      }
    })

    expect(durations).not.toBeNull()
    // 0.01ms parses as 0.00001s; anything under 1ms counts as "no motion".
    expect(durations!.transition).toBeLessThan(0.001)
    expect(durations!.animation).toBeLessThan(0.001)
  })

  test('primary text meets WCAG AA contrast', async ({ page }) => {
    await page.goto('/tools/batch-image-collage')
    await expect(page.getByTestId('collage-file-input')).toBeAttached()

    const contrast = await page.evaluate(() => {
      const parse = (value: string): [number, number, number] | null => {
        const match = value.match(/rgba?\(([^)]+)\)/)
        if (!match) return null
        const parts = match[1].split(',').map((part) => Number.parseFloat(part.trim()))
        return [parts[0], parts[1], parts[2]]
      }

      const luminance = ([r, g, b]: [number, number, number]) => {
        const channel = (value: number) => {
          const c = value / 255
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
        }
        return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
      }

      // Walk up for the first opaque background behind the heading.
      const backgroundOf = (element: Element | null): [number, number, number] => {
        let current: Element | null = element
        while (current) {
          const value = getComputedStyle(current).backgroundColor
          const rgb = parse(value)
          const alpha = value.includes('rgba') ? Number.parseFloat(value.split(',')[3]) : 1
          if (rgb && (alpha === 1 || alpha === 0)) {
            if (alpha === 1) return rgb
          }
          current = current.parentElement
        }
        return [255, 255, 255]
      }

      const heading = document.querySelector('h1, h2')
      if (!heading) return null
      const foreground = parse(getComputedStyle(heading).color)
      const background = backgroundOf(heading)
      if (!foreground) return null

      const light = luminance(foreground)
      const dark = luminance(background)
      const ratio = (Math.max(light, dark) + 0.05) / (Math.min(light, dark) + 0.05)
      return { ratio, foreground, background }
    })

    expect(contrast).not.toBeNull()
    // 4.5:1 is WCAG AA for normal text.
    expect(contrast!.ratio).toBeGreaterThanOrEqual(4.5)
  })
})
