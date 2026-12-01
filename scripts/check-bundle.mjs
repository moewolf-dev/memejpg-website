/**
 * Bundle budget gate (K-27).
 *
 * The tool is lazy-loaded, so the two numbers that matter are:
 * - the main entry, which every marketing page pays for;
 * - the collage chunk, which only the tool page pays for.
 *
 * Budgets are gzip sizes because that is what the user downloads.
 */

import { gzipSync } from 'node:zlib'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'

const DIST = path.resolve('dist/assets')

/**
 * kb(gzip) budgets. Raise deliberately, never to make CI pass.
 *
 * Current composition of the collage chunk: the compositor + 15 layouts, the task
 * pipeline and diagnostics panel, the automation surface, eight locales and
 * fflate for ZIP. That is ~72 kB gzip; 80 leaves headroom for one more feature
 * without inviting silent growth.
 */
const BUDGETS = {
  main: 175,
  collage: 80,
  total: 340,
}

function gzipKb(file) {
  const bytes = readFileSync(file)
  return gzipSync(bytes).length / 1024
}

if (!statSync(DIST, { throwIfNoEntry: false })) {
  console.error('check-bundle: dist/assets is missing — run `npm run build` first')
  process.exit(1)
}

const files = readdirSync(DIST).filter((name) => name.endsWith('.js'))
const entries = files.map((name) => ({ name, kb: gzipKb(path.join(DIST, name)) }))

const main = entries.find((entry) => /^index-.*\.js$/.test(entry.name))
const collage = entries.find((entry) => /^ImageCollageView-.*\.js$/.test(entry.name))

const problems = []
if (!main) problems.push('main entry chunk not found (index-*.js)')
if (!collage) problems.push('collage chunk not found (ImageCollageView-*.js)')

if (main && main.kb > BUDGETS.main) {
  problems.push(`main entry ${main.kb.toFixed(1)} kB gzip exceeds ${BUDGETS.main} kB`)
}
if (collage && collage.kb > BUDGETS.collage) {
  problems.push(`collage chunk ${collage.kb.toFixed(1)} kB gzip exceeds ${BUDGETS.collage} kB`)
}

const total = entries.reduce((sum, entry) => sum + entry.kb, 0)
if (total > BUDGETS.total) {
  problems.push(`all JS ${total.toFixed(1)} kB gzip exceeds ${BUDGETS.total} kB`)
}

console.log(
  `bundle: main ${main ? main.kb.toFixed(1) : '?'} kB gzip (budget ${BUDGETS.main}), ` +
    `collage ${collage ? collage.kb.toFixed(1) : '?'} kB gzip (budget ${BUDGETS.collage}), ` +
    `total ${total.toFixed(1)} kB (budget ${BUDGETS.total})`,
)

if (problems.length > 0) {
  console.error('check-bundle: FAILED')
  for (const problem of problems) console.error(`  - ${problem}`)
  process.exit(1)
}

console.log('check-bundle: OK')
