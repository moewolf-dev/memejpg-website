/**
 * Live deployment check (O-10 support).
 *
 * Static checks read what the deployment serves over HTTP; rendered checks need a
 * browser, because the tool page's canonical and structured data are injected by
 * JavaScript — fetching the HTML alone would report false failures on a perfectly
 * good deployment.
 *
 * Usage:
 *   node scripts/check-live.mjs <origin> [--require-tool] [--rendered]
 *
 *   --require-tool  "tool not in this deployment" is a failure (post-deploy gate)
 *   --rendered      also verify canonical / JSON-LD / title with Chromium
 *
 * Exit code 1 means at least one expectation failed.
 */

const args = process.argv.slice(2)
const base = (args[0] ?? 'https://memejpg.com').replace(/\/+$/, '')
const requireTool = args.includes('--require-tool')
const rendered = args.includes('--rendered')

const problems = []
const notes = []
let deployed = true

async function fetchText(url) {
  const response = await fetch(url, { redirect: 'follow' })
  return { status: response.status, headers: response.headers, text: await response.text(), url: response.url }
}

function expect(condition, message) {
  if (!condition) problems.push(message)
}

/** Static: files the deployment serves. */
async function staticChecks() {
  // sitemap.xml is a build artifact, so it is the reliable "does this deployment
  // include the tool" signal (the HTML shell looks the same before and after).
  const sitemap = await fetchText(`${base}/sitemap.xml`)
  expect(sitemap.status === 200, `sitemap.xml → ${sitemap.status}`)
  deployed = sitemap.text.includes('/tools/batch-image-collage')

  if (!deployed) {
    notes.push('sitemap.xml has no tool entry — this deployment predates the tool')
  }

  const sw = await fetchText(`${base}/sw.js`)
  const contentType = sw.headers.get('content-type') ?? ''
  const cacheControl = sw.headers.get('cache-control') ?? ''

  if (sw.status === 200 && /javascript/.test(contentType)) {
    expect(/no-store|no-cache/.test(cacheControl), `/sw.js cache-control is "${cacheControl}", expected no-store`)
  } else if (sw.status === 200 && /text\/html/.test(contentType)) {
    notes.push('/sw.js served the SPA shell — the worker is not in this deployment')
    if (deployed) problems.push('/sw.js is missing even though the deployment lists the tool');
  } else {
    expect(false, `/sw.js → ${sw.status} (${contentType || 'no content-type'})`)
  }

  // The download page and its release API are part of the product surface.
  expect(sitemap.text.includes('https://memejpg.com/download'), 'sitemap.xml has no /download entry')

  const download = await fetchText(`${base}/download`)
  expect(download.status === 200, `/download → ${download.status}`)

  const releases = await fetchText(`${base}/api/versions`)
  expect(releases.status === 200, `/api/versions → ${releases.status}`)
  try {
    const payload = JSON.parse(releases.text)
    expect(Array.isArray(payload.versions), '/api/versions has no versions array')
    const source = releases.headers.get('x-release-source') ?? 'github'
    notes.push(`releases: source ${source}, latest ${payload.latest?.version ?? 'none'}`)
  } catch {
    problems.push('/api/versions did not return JSON')
  }

  // SPA fallback must still work, whatever else changed.
  const fallback = await fetchText(`${base}/tools/definitely-missing-${Date.now()}`)
  expect(fallback.status === 200, `SPA fallback → ${fallback.status}, expected 200`)
  expect(/<div id="app"/.test(fallback.text), 'SPA fallback did not return the app shell')
}

/**
 * Rendered: values the app writes at runtime. Optional because it needs Chromium;
 * without it, `tests/e2e/functional/seo.spec.ts` covers the same assertions against
 * the same build.
 */
async function renderedChecks() {
  let chromium
  try {
    ;({ chromium } = await import('@playwright/test'))
  } catch {
    notes.push('--rendered skipped: @playwright/test is not installed')
    return
  }

  // Defensive macOS WindowServer/IOSurface guard: even though this script never
  // calls page.screenshot()/tracing, force Chromium's legacy path so a future edit
  // cannot accidentally enable CDPScreenshotNewSurface and accumulate IOSurfaces.
  // See playwright.config.ts and tests/e2e/helpers/capture-safety.ts for details.
  process.env.PLAYWRIGHT_LEGACY_SCREENSHOT = '1'
  let browser
  try {
    browser = await chromium.launch({ headless: true })
  } catch {
    notes.push('--rendered skipped: Chromium is not installed (npx playwright install chromium)')
    return
  }

  try {
    const page = await browser.newPage()
    await page.goto(`${base}/tools/batch-image-collage`, { waitUntil: 'domcontentloaded' })
    // The input is intentionally hidden; attached is the right condition.
    await page.waitForSelector('[data-testid="collage-file-input"]', { state: 'attached', timeout: 20_000 })

    const canonical = (await page.getAttribute('link[rel="canonical"]', 'href')) ?? ''
    expect(
      canonical === 'https://memejpg.com/tools/batch-image-collage',
      `canonical is "${canonical}", expected the production URL`,
    )

    const structured = await page.evaluate(
      () => document.querySelector('script[type="application/ld+json"]')?.textContent ?? '',
    )
    expect(structured.includes('SoftwareApplication'), 'tool page structured data is not SoftwareApplication')

    const title = await page.title()
    expect(/Batch Image Collage Maker/.test(title), `page title is "${title}"`)
    notes.push(`rendered: title "${title}", canonical ${canonical}`)
  } finally {
    await browser.close()
  }
}

try {
  await staticChecks()

  if (!deployed) {
    if (requireTool) problems.push('tool not in this deployment, but --require-tool was given')
  } else if (rendered) {
    await renderedChecks()
  } else {
    notes.push('canonical / structured data are rendered client-side; pass --rendered to check them here, or rely on tests/e2e/functional/seo.spec.ts')
  }
} catch (error) {
  problems.push(`request failed: ${error instanceof Error ? error.message : String(error)}`)
}

for (const note of notes) console.log(`note: ${note}`)
for (const problem of problems) console.error(`FAIL: ${problem}`)

if (problems.length > 0) {
  console.error(`check-live: ${problems.length} problem(s) against ${base}`)
  process.exit(1)
}

console.log(`check-live: OK against ${base}${deployed ? '' : ' (tool not deployed)'}`)
