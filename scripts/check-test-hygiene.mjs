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
 *
 * It also enforces the macOS WindowServer/IOSurface capture-safety contract for every
 * present and future E2E spec:
 *   - no trace/screenshot/video/recordVideo overrides, headed/debug flags, direct
 *     browser launches or direct screenshot calls in tests (automatic capture caused
 *     repeated WindowServer crashes through CDPScreenshotNewSurface / trace screenshots);
 *   - explicit `toHaveScreenshot`/screenshot APIs are allowed ONLY under
 *     tests/e2e/visual/, and every visual spec must carry the PLAYWRIGHT_ALLOW_SCREENSHOTS
 *     opt-in gate (set only by `npm run test:visual` / `test:visual:update`);
 *   - there is intentionally no allowlist/bypass for capture rules: new tools and
 *     unbuilt features inherit the global config + this static gate automatically.
 * It also requires every E2E spec to import the shared fixture (`helpers/test` or
 * `helpers/base-test`) rather than the raw `@playwright/test` test object, so the
 * capture-safety fixture and future shared safety checks cannot be bypassed.
 * Memory preflight lives in the runners (Playwright/Vitest global setup) plus
 * `getMemoryPreconditionReason()` in memory-sensitive specs; see
 * tests/e2e/helpers/system-memory.ts and `npm run check:memory`.
 * See playwright.config.ts and tests/e2e/helpers/capture-safety.ts for the full rationale.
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

/** 1-based line number for a regex match index, for actionable hygiene errors. */
function lineAt(text, index) {
  return text.slice(0, index).split('\n').length
}

const CAPTURE_OPTION = /\b(trace|screenshot|video|recordVideo)\s*:/g
const DIRECT_CAPTURE = /\.(?:screenshot|toHaveScreenshot)\s*\(/g
const FORBIDDEN_LAUNCH = /\b(?:chromium|firefox|webkit|browserType)\.launch\s*\(|\blaunchPersistentContext\s*\(/g
const HEADED_FLAG = /--headed\b|--kiosk\b|--start-fullscreen\b/g

for (const file of walk(ROOT)) {
  const relative = path.relative(ROOT, file).split(path.sep).join('/')
  const serviceWorkerSubject = ALLOWLISTED_FILES.has(relative)
  if (!serviceWorkerSubject) scanned += 1

  const text = readFileSync(file, 'utf8')
  const lines = text.split('\n')
  if (!serviceWorkerSubject) {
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

  // --- macOS WindowServer/IOSurface capture-safety rules (apply to EVERY spec,
  // including the service-worker spec: this is a process-level crash guard, not a
  // test-subject exception). No allowlist/bypass exists for these rules. ---
  for (const match of text.matchAll(CAPTURE_OPTION)) {
    problems.push(
      `${relative}:${lineAt(text, match.index)} sets Playwright capture option "${match[1]}:" — keep trace/screenshot/video/recordVideo off globally (macOS WindowServer/IOSurface guard)`,
    )
  }
  for (const match of text.matchAll(DIRECT_CAPTURE)) {
    if (!relative.startsWith('visual/')) {
      problems.push(
        `${relative}:${lineAt(text, match.index)} calls ${match[0].replace(/\s*\($/, '()')} outside tests/e2e/visual/ — automatic/functional tests must not capture screenshots (macOS WindowServer/IOSurface guard)`,
      )
    }
  }
  if (relative.startsWith('visual/')) {
    // Visual baselines are the only allowed capture users, but they must remain
    // explicitly opt-in via the shared helper used by the npm visual scripts.
    if (!/screenshotCaptureEnabled|PLAYWRIGHT_ALLOW_SCREENSHOTS/.test(text) || !/test\.skip\s*\(/.test(text)) {
      problems.push(
        `${relative} uses visual screenshots without the PLAYWRIGHT_ALLOW_SCREENSHOTS opt-in gate — import tests/e2e/helpers/capture-safety.ts and skip unless screenshotCaptureEnabled()`,
      )
    }
  }
  // Every spec must use the shared base/test fixture so auto capture guards and
  // future shared safety fixtures apply. Raw value imports from @playwright/test
  // are forbidden (type-only imports remain fine).
  for (const match of text.matchAll(/^import\s+([^\n]+?)\s+from\s+['"]@playwright\/test['"]/gm)) {
    const clause = match[1].trim()
    if (/^type\b/.test(clause)) continue
    const named = /^\{([\s\S]*)\}$/.exec(clause)
    if (named) {
      const specifiers = named[1].split(',').map((item) => item.trim()).filter(Boolean)
      if (specifiers.every((item) => item.startsWith('type '))) continue
    }
    problems.push(
      `${relative}:${lineAt(text, match.index)} imports @playwright/test values directly — import test/expect from helpers/test or helpers/base-test so shared safety fixtures apply`,
    )
  }
  if (!/from\s+['"][^'"]*helpers\/(?:test|base-test)['"]/.test(text)) {
    problems.push(`${relative}: must import the shared test fixture from helpers/test or helpers/base-test`)
  }
  for (const match of text.matchAll(FORBIDDEN_LAUNCH)) {
    problems.push(
      `${relative}:${lineAt(text, match.index)} launches a browser directly — use the shared Playwright config/ports so headless + legacy-screenshot guards apply`,
    )
  }
  for (const match of text.matchAll(HEADED_FLAG)) {
    problems.push(
      `${relative}:${lineAt(text, match.index)} requests headed/native-window mode (${match[0]}) — forbidden by the macOS WindowServer capture guard`,
    )
  }
  if (/\bheadless\s*:\s*false\b|\bPWDEBUG\b/.test(text)) {
    const index = text.search(/\bheadless\s*:\s*false\b|\bPWDEBUG\b/)
    problems.push(
      `${relative}:${lineAt(text, index)} attempts headed/debug Playwright execution — forbidden by the macOS WindowServer capture guard`,
    )
  }
}

// --- Script-level browser launch safety (scripts/*.mjs) ---
// A future check/build script must not bypass the Playwright config. Any script
// that launches Chromium/Firefox/WebKit directly must force headless mode and
// the legacy screenshot path, and must not request capture options or headed UI.
const SCRIPT_ROOT = path.resolve('scripts')
const SCRIPT_CAPTURE_OPTION = /\b(trace|screenshot|video|recordVideo)\s*:/g
let scriptScanned = 0
for (const entry of readdirSync(SCRIPT_ROOT)) {
  if (!/\.(?:mjs|js|ts)$/.test(entry) || entry === 'check-test-hygiene.mjs') continue
  scriptScanned += 1
  const relative = `scripts/${entry}`
  const text = readFileSync(path.join(SCRIPT_ROOT, entry), 'utf8')
  const launches = [...text.matchAll(FORBIDDEN_LAUNCH)]
  if (launches.length > 0) {
    const hasLegacy = text.includes('PLAYWRIGHT_LEGACY_SCREENSHOT')
    const hasHeadless = /headless\s*:\s*true/.test(text)
    if (!hasLegacy || !hasHeadless) {
      problems.push(
        `${relative}: launches a browser directly without both PLAYWRIGHT_LEGACY_SCREENSHOT=1 and launch({ headless: true }) — required by the macOS WindowServer capture guard`,
      )
    }
  }
  for (const match of text.matchAll(SCRIPT_CAPTURE_OPTION)) {
    problems.push(
      `${relative}:${lineAt(text, match.index)} sets Playwright capture option "${match[1]}:" — keep trace/screenshot/video/recordVideo off (macOS WindowServer/IOSurface guard)`,
    )
  }
  if (/\bheadless\s*:\s*false\b|--headed\b|--kiosk\b|--start-fullscreen\b|\bPWDEBUG\b/.test(text)) {
    const index = text.search(/\bheadless\s*:\s*false\b|--headed\b|--kiosk\b|--start-fullscreen\b|\bPWDEBUG\b/)
    problems.push(`${relative}:${lineAt(text, index)} requests headed/debug browser mode — forbidden by the macOS WindowServer capture guard`)
  }
}

if (problems.length > 0) {
  for (const problem of problems) console.error(`check-test-hygiene: ${problem}`)
  console.error(`check-test-hygiene: ${problems.length} problem(s) in ${scanned} spec file(s) / ${scriptScanned} script(s)`)
  process.exit(1)
}

console.log(`check-test-hygiene: OK (${scanned} spec files, ${scriptScanned} scripts; capture safety enforced)`)
