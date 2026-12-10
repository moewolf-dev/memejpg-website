import { describe, expect, it } from 'vitest'

import { messages } from '../../src/plugins/i18n'
import { tools } from '../../src/data/tools'

/**
 * Every `nameKey` / `descriptionKey` in the tools data must resolve in the site
 * dictionaries.
 *
 * The collage card pointed at `collage.title`, which only exists in the collage tool's
 * own namespace — on /tools it rendered the raw key. Data-driven keys are invisible to
 * the template scanner, so they are checked here.
 */

function resolve(tree: Record<string, unknown>, key: string): unknown {
  return key.split('.').reduce<unknown>((node, segment) => {
    if (typeof node !== 'object' || node === null) return undefined
    return (node as Record<string, unknown>)[segment]
  }, tree)
}

describe('tools data keys', () => {
  for (const locale of Object.keys(messages) as Array<keyof typeof messages>) {
    it(`resolves every tool name and description in ${locale}`, () => {
      const tree = messages[locale] as unknown as Record<string, unknown>
      const missing = tools.flatMap((tool) =>
        [tool.nameKey, tool.descriptionKey]
          .filter((key) => typeof resolve(tree, key) !== 'string')
          .map((key) => `${tool.id}: ${key}`),
      )
      expect(missing).toEqual([])
    })
  }
})
