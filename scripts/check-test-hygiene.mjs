/**
 * Test hygiene gate.
 *
 * Two failure modes kept showing up while building this tool:
 *   1. a test that swallows an error (`catch(() => false)`) and then "passes"
 *      without exercising anything;
 *   2. a test that returns early when a precondition is missing, so the assertion
 *      never runs and the report still says passed.
 *
 * Both are legitimate occasionally (closing a menu that may not be open). The rule is
 * therefore "justify, don't hide": a line doing either must carry an `allow-silent:`
 * comment with the reason, and this script fails otherwise.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve('tests/e2e')
const SILENT = /\.catch\(\s*\(\s*\)\s*=>\s*(?:false|undefined|0|null)\s*\)/
const EARLY_RETURN = /^\s*if\s*\([^)]*\)\s*\{\s*(?:return|test\.skip)/

/** Files/lines where the pattern is the test's subject rather than an escape hatch. */
const ALLOWLISTED_FILES = new Set([
  // The offline suite intentionally provokes failed requests.
  'offline/service-worker.spec.ts',
])

function walk(directory) {
  const out = []
  for (const entry of readdirSync(directory)) {
    const full = path.join(directory, entry)
    if (statSync(full).isDirectory()) out.push(...walk(full))
    else if (entry.endsWith('.spec.ts')) out.push(full)
  }
  return out
}

const problems = []
let scanned = 0

for (const file of walk(ROOT)) {
  const relative = path.relative(ROOT, file)
  if (ALLOWLISTED_FILES.has(relative)) continue
  scanned += 1

  const lines = readFileSync(file, 'utf8').split('\n')
  lines.forEach((line, index) => {
    // The justification usually sits in the comment block directly above the code.
    const context = lines.slice(Math.max(0, index - 3), index + 1).join('\n')
    const allowed = context.includes('allow-silent:')
    if (SILENT.test(line) && !allowed) {
      problems.push(`${relative}:${index + 1} swallows an error — justify with "allow-silent: <reason>"`)
    }
    if (EARLY_RETURN.test(line) && !allowed && !line.includes('test.skip(')) {
      problems.push(`${relative}:${index + 1} returns early without an "allow-silent:" reason`)
    }
  })
}

if (problems.length > 0) {
  for (const problem of problems) console.error(`check-test-hygiene: ${problem}`)
  console.error(`check-test-hygiene: ${problems.length} problem(s) in ${scanned} spec file(s)`)
  process.exit(1)
}

console.log(`check-test-hygiene: OK (${scanned} spec files)`)
