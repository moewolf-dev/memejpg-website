import type { Page } from '@playwright/test'

/**
 * WCAG contrast measurement for real rendered elements (K-28).
 *
 * Two things make a naive implementation lie:
 * - foreground colours are often `rgba(0,0,0,0.6)`; ignoring alpha reports a perfect
 *   21:1 for text that is actually grey;
 * - the background may be transparent, so the effective colour is whatever opaque
 *   ancestor paints behind it.
 *
 * Both are handled here: colours are composited before the ratio is computed.
 */

export interface ContrastSample {
  role: string
  text: string
  fontSize: number
  fontWeight: number
  ratio: number
}

const SAMPLE_TARGETS: Array<{ role: string; selector: string }> = [
  { role: 'heading', selector: 'h1' },
  { role: 'section-heading', selector: 'h2' },
  { role: 'body', selector: '.text-body-2' },
  { role: 'caption', selector: '.text-caption' },
  { role: 'button', selector: 'button' },
  { role: 'link', selector: 'a[href]' },
  { role: 'error', selector: '.text-error' },
]

/** Reads computed colours and returns the WCAG ratio for each element found. */
export async function measureContrast(page: Page): Promise<ContrastSample[]> {
  return await page.evaluate((targets) => {
    type Rgba = { r: number; g: number; b: number; a: number }

    const parse = (value: string): Rgba | null => {
      const match = value.match(/rgba?\(([^)]+)\)/)
      if (!match) return null
      const parts = match[1].split(',').map((part) => Number.parseFloat(part.trim()))
      return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 }
    }

    const over = (top: Rgba, bottom: Rgba): Rgba => ({
      r: top.r * top.a + bottom.r * (1 - top.a),
      g: top.g * top.a + bottom.g * (1 - top.a),
      b: top.b * top.a + bottom.b * (1 - top.a),
      a: 1,
    })

    const luminance = ({ r, g, b }: Rgba) => {
      const channel = (value: number) => {
        const c = value / 255
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      }
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
    }

    const effectiveBackground = (element: Element | null): Rgba => {
      let current: Element | null = element
      let result: Rgba = { r: 255, g: 255, b: 255, a: 1 }
      const layers: Rgba[] = []

      while (current) {
        const colour = parse(getComputedStyle(current).backgroundColor)
        if (colour && colour.a > 0) {
          layers.push(colour)
          if (colour.a === 1) break
        }
        current = current.parentElement
      }

      // Composite from the furthest ancestor forward.
      for (const layer of layers.reverse()) result = over(layer, result)
      return result
    }

    const samples: Array<{
      role: string
      text: string
      fontSize: number
      fontWeight: number
      ratio: number
    }> = []

    for (const target of targets) {
      const element = document.querySelector(target.selector)
      if (!element) continue
      const text = element.textContent?.trim() ?? ''
      if (text === '') continue

      const style = getComputedStyle(element)
      const foreground = parse(style.color)
      if (!foreground) continue

      const background = effectiveBackground(element)
      const composited = foreground.a < 1 ? over(foreground, background) : foreground

      const lighter = Math.max(luminance(composited), luminance(background))
      const darker = Math.min(luminance(composited), luminance(background))
      const ratio = Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100

      samples.push({
        role: target.role,
        text: text.slice(0, 40),
        fontSize: Number.parseFloat(style.fontSize),
        fontWeight: Number.parseInt(style.fontWeight, 10) || 400,
        ratio,
      })
    }

    return samples
  }, SAMPLE_TARGETS)
}

/** WCAG AA threshold: 3:1 for large text, 4.5:1 otherwise. */
export function requiredRatio(fontSize: number, fontWeight: number): number {
  const large = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700)
  return large ? 3 : 4.5
}
