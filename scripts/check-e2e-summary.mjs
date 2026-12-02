/**
 * Consumes `test-results/summary.json` (written by the stage reporter).
 *
 * The reporter already classifies failures; nothing was reading the result, so a
 * run that reported "infrastructure 3" looked the same as a real regression to CI.
 * This gate fails only on `productRegressions`, and prints the classification so a
 * human sees *why* something failed without opening the log.
 *
 * Usage: node scripts/check-e2e-summary.mjs [--allow-missing]
 */

import { readFileSync } from 'node:fs'
import path from 'node:path'

const SUMMARY = path.resolve('test-results/summary.json')
const allowMissing = process.argv.includes('--allow-missing')

let summary
try {
  summary = JSON.parse(readFileSync(SUMMARY, 'utf8'))
} catch {
  if (allowMissing) {
    console.log('check-e2e-summary: no summary found (allowed)')
    process.exit(0)
  }
  console.error('check-e2e-summary: test-results/summary.json missing — run the E2E suite first')
  process.exit(1)
}

const projects = summary.projects ?? {}
const classes = summary.failureClasses ?? {}
const stages = summary.failuresByStage ?? {}
const layouts = summary.failuresByLayout ?? {}
const regressions = summary.productRegressions ?? 0

console.log(`check-e2e-summary: status=${summary.status} productRegressions=${regressions}`)
for (const [project, counts] of Object.entries(projects)) {
  console.log(
    `  ${project}: passed ${counts.passed}, failed ${counts.failed}, skipped ${counts.skipped}` +
      (counts.flaky ? `, flaky ${counts.flaky}` : ''),
  )
}

if (Object.keys(classes).length > 0) {
  console.log('  by class:')
  for (const [name, count] of Object.entries(classes)) console.log(`    ${name}: ${count}`)
}
if (Object.keys(stages).length > 0) {
  console.log('  by stage:')
  for (const [name, count] of Object.entries(stages)) console.log(`    ${name}: ${count}`)
}
if (Object.keys(layouts).length > 0) {
  console.log('  by layout:')
  for (const [name, count] of Object.entries(layouts)) console.log(`    ${name}: ${count}`)
}

for (const failure of summary.failed ?? []) {
  console.log(`  FAILED [${failure.problemClass}] ${failure.project}: ${failure.title} — ${failure.reason}`)
}

if (regressions > 0) {
  console.error(`check-e2e-summary: ${regressions} product regression(s)`)
  process.exit(1)
}

// Infrastructure-only failures (artifact plumbing, dead browser) are reported but do
// not fail the gate: retrying the job is the correct response to those.
const infraOnly = (summary.failed ?? []).every((failure) => failure.problemClass === 'infrastructure')
if ((summary.failed ?? []).length > 0 && !infraOnly) {
  console.error('check-e2e-summary: non-infrastructure failures present')
  process.exit(1)
}

console.log('check-e2e-summary: OK')
