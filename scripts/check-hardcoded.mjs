/**
 * Hardcoded-string gate.
 *
 * Text baked into a template is invisible to the translation workflow: it renders in
 * English for every visitor and no parity check can see it. This scans `.vue`
 * templates for literal text nodes and fails, with two kinds of exceptions:
 *   - brand and product names that must not be translated;
 *   - files listed below, where the content is long-form legal copy that still needs
 *     a dedicated translation pass (tracked in the plan).
 */

import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

const ROOTS = ['src', 'sub']
const ALLOWED_WORDS = new Set([
  'MemeJPG', 'GitHub', 'Google', 'Windows', 'macOS', 'Linux', 'Apple', 'Intel',
  'PNG', 'JPEG', 'WebP', 'JPG', 'GIF', 'APNG', 'ZIP', 'PDF', 'SVG', 'Pro', 'Free',
  // Partner sites and product names: proper nouns, not translated.
  'Graphock', 'MoeIcons', 'MonkeyKnows', 'Poy8',
])
// Legal pages are English-only by decision (D-36 in the plan). Translating a legal
// document is a commitment we are not making, so the copy stays in one language and
// `tests/e2e/functional/legal.spec.ts` pins that behaviour for every locale.
const ALLOWED_FILES = new Map([
  ['src/views/PrivacyView.vue', 'English-only by decision D-36'],
  ['src/views/TermsView.vue', 'English-only by decision D-36'],
])

const TEXT_NODE = />\s*([A-Za-z][A-Za-z0-9 ,.'’&/:%-]{3,})\s*</g

function walk(directory, out) {
  for (const entry of readdirSync(directory)) {
    if (entry === 'node_modules' || entry.startsWith('.')) continue
    const full = path.join(directory, entry)
    if (statSync(full).isDirectory()) walk(full, out)
    else if (entry.endsWith('.vue')) out.push(full)
  }
  return out
}

const problems = []
const files = ROOTS.flatMap((root) => walk(root, []))

for (const file of files) {
  const relative = path.relative(process.cwd(), file)
  if (ALLOWED_FILES.has(relative)) continue

  const source = readFileSync(file, 'utf8')
  const template = source.match(/<template>([\s\S]*)<\/template>/)
  if (!template) continue

  template[1].split('\n').forEach((line) => {
    if (line.includes('{{') || line.includes('$t(') || line.includes('v-html')) return
    for (const match of line.matchAll(TEXT_NODE)) {
      const text = match[1].trim()
      if (text.startsWith('mdi-')) continue
      if (ALLOWED_WORDS.has(text)) continue
      if (/^[\d\s.,:/-]+$/.test(text)) continue
      problems.push(`${relative}: ${text.slice(0, 60)}`)
    }
  })
}

if (problems.length > 0) {
  for (const problem of problems) console.error(`check-hardcoded: ${problem}`)
  console.error(`check-hardcoded: ${problems.length} hardcoded string(s); move them to the locale files`)
  process.exit(1)
}

console.log(`check-hardcoded: OK (${files.length} components)`)
