/** Writes the lazy docs locale payload consumed by /docs; check-i18n verifies it stays in sync. */
import { writeFileSync } from 'node:fs'

import { DOCS_CATALOG } from '../src/docs/catalog.ts'

writeFileSync(new URL('../public/docs-i18n.json', import.meta.url), `${JSON.stringify(DOCS_CATALOG)}\n`)
console.log('sync-docs-i18n: wrote public/docs-i18n.json')
