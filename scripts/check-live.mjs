/**
 * Live deployment check (O-10 support, A-18a evidence).
 *
 * Verifies the properties that can only be observed on a deployed origin: cache
 * headers on the worker, the SPA fallback, the canonical on the tool page, the
 * sitemap entry, and — when the blog origin is given — the canonical the blog
 * advertises.
 *
 * Usage:
 *   node scripts/check-live.mjs https://memejpg.com
 *   node scripts/check-live.mjs https://<preview>.pages.dev --blog https://blog.memejpg.com
 *   node scripts/check-live.mjs https://<preview>.pages.dev --require-tool
 *
 * Without `--require-tool`, an origin that predates the tool is reported as a note
 * (so the script is useful before the first deploy); with it, "not deployed" fails.
 *
 * Exit code 1 means at least one expectation failed; every failure prints what was
 * expected and what arrived.
 */

const args = process.argv.slice(2)
const base = (args[0] ?? 'https://memejpg.com').replace(/\/+$/, '')
const requireTool = args.includes('--require-tool')
const blogIndex = args.indexOf('--blog')
const blog = blogIndex === -1 ? null : (args[blogIndex + 1] ?? '').replace(/\/+$/, '')

const problems = []
const notes = []
/** Set when the origin clearly predates this feature set (SPA shell everywhere). */
let notDeployed = false

async function fetchText(url) {
  const response = await fetch(url, { redirect: 'follow' })
  return { status: response.status, headers: response.headers, text: await response.text() }
}

function expect(condition, message) {
  if (!condition) problems.push(message)
}

/**
 * The tool is shipped behind `VITE_COLLAGE_ENABLED`; a rollback makes this route
 * 404 on purpose, so "not deployed yet" is reported as a note, not a failure.
 */
async function checkToolPage() {
  const url = `${base}/tools/batch-image-collage`
  const { status, text } = await fetchText(url)

  if (status === 404) {
    notes.push(`${url} → 404 (tool not deployed on this origin, or the release flag is off)`)
    return
  }

  expect(status === 200, `${url} → ${status}, expected 200`)
  if (!/Batch Image Collage Maker/.test(text)) {
    // Same situation as /sw.js: the SPA fallback answers, so the build on this
    // origin simply does not include the tool yet.
    notes.push(`${url} → SPA shell, tool not deployed on this origin`)
    notDeployed = true
    return
  }

  const canonical = /<link[^>]+rel="canonical"[^>]+href="([^"]+)"/.exec(text)?.[1] ?? ''
  expect(
    canonical === 'https://memejpg.com/tools/batch-image-collage',
    `canonical is "${canonical}", expected the production URL`,
  )

  const structured = /<script type="application\/ld\+json">(.*?)<\/script>/s.exec(text)?.[1] ?? ''
  expect(structured.includes('SoftwareApplication'), 'tool page structured data is not SoftwareApplication')
}

async function checkServiceWorker() {
  const url = `${base}/sw.js`
  const { status, headers } = await fetchText(url)
  const contentType = headers.get('content-type') ?? ''

  // Before the first deployment the SPA fallback answers /sw.js with HTML. That is
  // "not deployed yet", not a broken worker — say so once and move on.
  if (status === 200 && /text\/html/.test(contentType)) {
    notes.push(`${url} → served the SPA shell (worker not deployed on this origin)`)
    notDeployed = true
    return
  }

  expect(status === 200, `${url} → ${status}, expected 200`)
  expect(/javascript/.test(contentType), `/sw.js content-type is "${contentType}"`)

  const cacheControl = headers.get('cache-control') ?? ''
  expect(/no-store|no-cache/.test(cacheControl), `/sw.js cache-control is "${cacheControl}", expected no-store`)
}

async function checkSpaFallback() {
  const url = `${base}/tools/does-not-exist-${Date.now()}`
  const { status, text } = await fetchText(url)
  expect(status === 200, `SPA fallback ${url} → ${status}, expected 200`)
  expect(/<div id="app"/.test(text), 'SPA fallback did not return the app shell')
}

async function checkSitemap() {
  const { status, text } = await fetchText(`${base}/sitemap.xml`)
  expect(status === 200, `sitemap.xml → ${status}`)
  if (notDeployed) {
    notes.push('sitemap entry cannot be checked until the tool is deployed')
    return
  }
  expect(text.includes('/tools/batch-image-collage'), 'sitemap.xml has no entry for the tool')
}

async function checkBlogCanonical() {
  if (!blog) return
  const { status, text } = await fetchText(blog)
  expect(status === 200, `${blog} → ${status}`)

  const canonical = /<link[^>]+rel="canonical"[^>]+href="([^"]+)"/.exec(text)?.[1] ?? ''
  notes.push(`blog canonical → ${canonical || '(none)'}`)

  // A-18a: the known debt is the blog canonical pointing at a different origin than
  // the blog itself, which makes the two public blog URLs duplicates of a third one.
  if (canonical !== '' && canonical !== `${blog}/`) {
    notes.push(`A-18a: blog canonical (${canonical}) does not match its own origin (${blog}/)`)
  }
  if (canonical.includes('pages.dev')) {
    notes.push('A-18a: canonical targets pages.dev, a third origin serving different content')
  }
}

try {
  await checkServiceWorker()
  await checkToolPage()
  await checkSpaFallback()
  await checkSitemap()
  await checkBlogCanonical()
} catch (error) {
  problems.push(`request failed: ${error instanceof Error ? error.message : String(error)}`)
}

if (requireTool && notDeployed) {
  console.error(`FAIL: ${base} does not serve the tool, but --require-tool was given`)
  problems.push('tool not deployed on this origin')
}

for (const note of notes) console.log(`note: ${note}`)
for (const problem of problems) console.error(`FAIL: ${problem}`)

if (problems.length > 0) {
  console.error(`check-live: ${problems.length} problem(s) against ${base}`)
  process.exit(1)
}

console.log(`check-live: OK against ${base}`)
