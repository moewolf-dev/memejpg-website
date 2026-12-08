import { describe, expect, it } from 'vitest'

import { messages } from '../../src/plugins/i18n'

/**
 * The site dictionaries are eight hand-maintained trees in one file. Nothing used to
 * check them: a key added to English and forgotten in Japanese renders the raw key to
 * that visitor. This mirrors the tool's parity check for the site.
 */

type Tree = Record<string, unknown>
const locales = Object.keys(messages) as Array<keyof typeof messages>

function flatten(value: Tree, prefix = '', out = new Map<string, string>()): Map<string, string> {
  for (const [key, entry] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof entry === 'string') out.set(path, entry)
    else if (Array.isArray(entry)) entry.forEach((item, index) => out.set(`${path}.${index}`, String(item)))
    else if (entry && typeof entry === 'object') flatten(entry as Tree, path, out)
  }
  return out
}

const reference = flatten(messages.en as Tree)

function placeholders(text: string): Set<string> {
  return new Set([...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]))
}

describe('site dictionaries', () => {
  it('has the same keys in every locale', () => {
    for (const locale of locales) {
      const flat = flatten(messages[locale] as Tree)
      const missing = [...reference.keys()].filter((key) => !flat.has(key))
      const extra = [...flat.keys()].filter((key) => !reference.has(key))
      expect({ locale, missing, extra }).toEqual({ locale, missing: [], extra: [] })
    }
  })

  it('has no empty values', () => {
    for (const locale of locales) {
      const empty = [...flatten(messages[locale] as Tree)].filter(([, value]) => value.trim() === '')
      expect({ locale, empty: empty.map(([key]) => key) }).toEqual({ locale, empty: [] })
    }
  })

  it('uses the same placeholders in every locale', () => {
    for (const locale of locales) {
      for (const [key, text] of flatten(messages[locale] as Tree)) {
        const expected = placeholders(reference.get(key) ?? '')
        const actual = placeholders(text)
        expect(
          { key, missing: [...expected].filter((name) => !actual.has(name)) },
          `${locale}:${key}`,
        ).toEqual({ key, missing: [] })
      }
    }
  })
})
