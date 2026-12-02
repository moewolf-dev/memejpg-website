import { readdirSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { listLayouts } from '../../sub/batch-image-collage/core/layouts'

/**
 * I-05 (visual review): every layout has baselines on every engine, and no baseline
 * belongs to a layout that no longer exists.
 *
 * Stale files are the real risk here: a renamed layout keeps passing because its old
 * images are simply never compared, so coverage silently shrinks.
 */

const ROOT = path.resolve(__dirname, '../e2e/snapshots')
const ENGINES = ['chromium', 'firefox', 'webkit']
const RATIOS = ['square', 'tall']

describe('visual baseline coverage (I-05)', () => {
  it('has one baseline per layout, ratio and engine', () => {
    const ids = listLayouts().map((layout) => layout.id)
    for (const engine of ENGINES) {
      const directory = path.join(ROOT, engine, 'visual/layouts.spec.ts')
      const files = new Set(readdirSync(directory))
      for (const id of ids) {
        for (const ratio of RATIOS) {
          expect(files.has(`${id}-${ratio}.png`), `${engine} is missing ${id}-${ratio}.png`).toBe(true)
        }
      }
    }
  })

  it('has no baseline for a layout that no longer exists', () => {
    const ids = new Set(listLayouts().map((layout) => layout.id))
    for (const engine of ENGINES) {
      const directory = path.join(ROOT, engine, 'visual/layouts.spec.ts')
      for (const file of readdirSync(directory)) {
        const match = /^(.*)-(square|tall)\.png$/.exec(file)
        expect(match, `unexpected file ${file}`).not.toBeNull()
        if (!match) continue
        expect(ids.has(match[1]), `${engine}/${file} has no matching layout`).toBe(true)
      }
    }
  })

  it('keeps the three engines in step', () => {
    const counts = ENGINES.map((engine) => readdirSync(path.join(ROOT, engine, 'visual/layouts.spec.ts')).length)
    expect(new Set(counts).size, `engines disagree: ${counts.join(', ')}`).toBe(1)
  })
})
