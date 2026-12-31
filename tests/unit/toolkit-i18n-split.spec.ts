import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { FIT_LOCALES, expandFitCatalog, type PackedCatalog } from '../../sub/image-fit-tools/i18n/base'
import { IMAGE_TOOLKIT_CATALOG } from '../../sub/image-toolkit/i18n/catalog'
import { TOOLKIT_SHARED_CATALOG } from '../../sub/image-toolkit/i18n/shared'

const TOOL_DIR = path.join(process.cwd(), 'sub/image-toolkit/i18n/tools')

function loadToolCatalogs(): Record<string, PackedCatalog> {
  const out: Record<string, PackedCatalog> = {}
  for (const file of readdirSync(TOOL_DIR).filter((name) => name.endsWith('.ts'))) {
    const source = readFileSync(path.join(TOOL_DIR, file), 'utf8')
    const keys = JSON.parse(/keys:\s*("(?:[^"\\]|\\.)*")/.exec(source)![1]) as string
    const order = JSON.parse(/order:\s*(\[[^\]]*\])/.exec(source)![1]) as number[]
    const values = JSON.parse(/values:\s*("(?:[^"\\]|\\.)*")/.exec(source)![1]) as string
    out[file.slice(0, -3)] = { keys, order, values }
  }
  return out
}

function flat(catalog: PackedCatalog): Map<string, string> {
  const map = new Map<string, string>()
  const keys = catalog.keys.split(']')
  const rows = catalog.values.split('|')
  for (let localeIndex = 0; localeIndex < FIT_LOCALES.length; localeIndex += 1) {
    const row = catalog.order ? catalog.order.indexOf(localeIndex) : localeIndex
    const values = rows[row].split('[')
    keys.forEach((key, index) => map.set(`${FIT_LOCALES[localeIndex]}:${key}`, values[index] ?? ''))
  }
  return map
}

describe('image-toolkit per-tool i18n split', () => {
  const oldFlat = flat(IMAGE_TOOLKIT_CATALOG)
  const shared = flat(TOOLKIT_SHARED_CATALOG)
  const toolCatalogs = loadToolCatalogs()
  const allCatalogs = [shared, ...Object.values(toolCatalogs).map(flat)]

  it('keeps the shared workbench catalog small and metadata-compare route-scoped', () => {
    expect(TOOLKIT_SHARED_CATALOG.keys.split(']').length).toBe(29)
    expect(shared.has('en:imageToolkit.process')).toBe(true)
    expect(shared.has('en:sizeReport.exportJson')).toBe(true)
    expect(shared.has('en:meta.result')).toBe(false)
    const metaCatalog = flat(toolCatalogs['metadata-compare'])
    expect(metaCatalog.get('en:meta.result')).toBe(oldFlat.get('en:meta.result'))
    expect([...metaCatalog.keys()].every((key) => key.includes(':meta.'))).toBe(true)
    const view = readFileSync(path.join(process.cwd(), 'sub/metadata-compare/views/MetadataCompareView.vue'), 'utf8')
    expect(view).toContain("image-toolkit/i18n/tools/metadata-compare")
    expect(view).not.toContain("image-toolkit/i18n/catalog")
  })

  it('preserves every old eight-language key/value in the shared and per-tool split', () => {
    const missing: string[] = []
    for (const [localeKey, value] of oldFlat) {
      const found = allCatalogs.some((catalog) => catalog.get(localeKey) === value)
      if (!found) missing.push(localeKey)
    }
    expect(missing).toEqual([])
  })

  it('keeps each split catalog valid for all eight locales and imported by its route view', () => {
    for (const [slug, catalog] of Object.entries(toolCatalogs)) {
      const keys = catalog.keys.split(']')
      for (const locale of FIT_LOCALES) {
        const tree = expandFitCatalog(catalog, locale)
        expect(tree).toBeTruthy()
      }
      expect(keys.length).toBeGreaterThan(0)
      const viewPath = path.join(process.cwd(), `sub/${slug}/views`)
      const view = readdirSync(viewPath).find((name) => name.endsWith('.vue'))
      expect(view, `${slug} has a view`).toBeTruthy()
      const source = readFileSync(path.join(viewPath, view!), 'utf8')
      expect(source, `${slug} imports its own catalog`).toContain(`image-toolkit/i18n/tools/${slug}`)
      expect(source).toContain('mergeToolkitCatalog')
    }
  })
})
