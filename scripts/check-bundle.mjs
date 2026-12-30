/**
 * Bundle budget gate (K-27 + capacity architecture, 2026-12-30).
 *
 * Two kinds of numbers are enforced:
 *
 * 1. The original per-entry budgets (main, collage, image-fit, document/social,
 *    initial JS, HTML) are kept unchanged.
 * 2. The route-split architecture adds:
 *    - a Vite-manifest static dependency-closure check for every tool route
 *      (each route owns a real implementation chunk and never pulls another
 *      route's entry chunk into its static closure);
 *    - fixed per-route actual-JS tiers (initial + route static imports/preloads);
 *    - one frozen, 100-tool total JS budget that counts every `.js` file under
 *      `dist/` (including public static tools, service workers and blog JS) so
 *      code cannot be moved outside the metered bundle.
 *
 * Gzip sizes use Node's default zlib.gzipSync parameters, exactly as before.
 */

import { gzipSync } from 'node:zlib'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const DIST = path.resolve(ROOT, 'dist')
const ASSETS = path.join(DIST, 'assets')
const MANIFEST_FILE = path.join(DIST, '.vite', 'manifest.json')

/**
 * kB(gzip) budgets. The old per-entry budgets are frozen (do not raise them to
 * make CI pass). The 100-tool total budget is calculated once from the
 * capacity formula in docs/BUNDLE-CAPACITY-100.md; future batches must fit it,
 * not raise it.
 */
const BUDGETS = {
  main: 175,
  collage: 90,
  imageFitWorkbench: 45,
  documentPhoto: 12,
  socialAvatar: 12,
  // One-time 100-tool total gate (950 KiB gzip = 972,800 bytes).
  total100: 950,
  // K-27 first paint: the HTML shell plus everything the first paint needs.
  html: 4,
  initial: 200,
  // Fixed per-route actual JS tiers (initial entry + all static imports).
  publicRoute: 160,
  toolkitRoute: 190,
  fitRoute: 180,
  collageRoute: 205,
  // Prebuilt static Color Tone bundle (independent Vite app in public/).
  colorTone: 120,
}

const KB = 1024
const MIN_ROUTE_OWN_GZIP_BYTES = 512

function gzipBytes(file) {
  return gzipSync(readFileSync(file)).length
}

function kb(bytes) {
  return (bytes / KB).toFixed(1)
}

if (!existsSync(ASSETS) || !existsSync(MANIFEST_FILE)) {
  console.error('check-bundle: dist/assets or dist/.vite/manifest.json is missing — run `npm run build` first')
  process.exit(1)
}

const manifest = JSON.parse(readFileSync(MANIFEST_FILE, 'utf8'))
const gzipCache = new Map()
function gz(file) {
  if (!gzipCache.has(file)) {
    const absolute = path.join(DIST, file)
    if (!existsSync(absolute)) throw new Error(`manifest references missing file: ${file}`)
    gzipCache.set(file, gzipBytes(absolute))
  }
  return gzipCache.get(file)
}

/** Static import closure (manifest keys); excludes dynamic imports on purpose. */
function closure(key) {
  const seen = new Set()
  const walk = (current) => {
    const entry = manifest[current]
    if (!entry?.file || !entry.file.endsWith('.js')) return
    if (seen.has(entry.file)) return
    seen.add(entry.file)
    for (const imported of entry.imports ?? []) walk(imported)
  }
  walk(key)
  return [...seen]
}

function filesGzip(files) {
  return [...new Set(files)].reduce((sum, file) => sum + gz(file), 0)
}

function findAsset(regex) {
  const names = readdirSync(ASSETS).filter((name) => regex.test(name) && name.endsWith('.js'))
  if (names.length !== 1) return null
  return { name: names[0], bytes: gz(`assets/${names[0]}`) }
}

const problems = []

// ---------------------------------------------------------------------------
// Old chunk budgets (preserved exactly)
// ---------------------------------------------------------------------------
const main = findAsset(/^index-.*\.js$/)
const collage = findAsset(/^ImageCollageView-.*\.js$/)
const imageFitWorkbench = findAsset(/^ImageFitWorkbench-.*\.js$/)
const documentPhoto = findAsset(/^DocumentPhotoView-.*\.js$/)
const socialAvatar = findAsset(/^SocialAvatarView-.*\.js$/)

if (!main) problems.push('main entry chunk not found (index-*.js)')
if (!collage) problems.push('collage chunk not found (ImageCollageView-*.js)')
if (!imageFitWorkbench) problems.push('image-fit workbench chunk not found (ImageFitWorkbench-*.js)')
if (!documentPhoto) problems.push('document photo chunk not found (DocumentPhotoView-*.js)')
if (!socialAvatar) problems.push('social avatar chunk not found (SocialAvatarView-*.js)')

for (const [label, entry, budget] of [
  ['main entry', main, BUDGETS.main],
  ['collage chunk', collage, BUDGETS.collage],
  ['image-fit workbench', imageFitWorkbench, BUDGETS.imageFitWorkbench],
  ['document photo chunk', documentPhoto, BUDGETS.documentPhoto],
  ['social avatar chunk', socialAvatar, BUDGETS.socialAvatar],
]) {
  if (entry && entry.bytes > budget * KB) {
    problems.push(`${label} ${kb(entry.bytes)} kB gzip exceeds ${budget} kB`)
  }
}

// ---------------------------------------------------------------------------
// Initial closure + HTML
// ---------------------------------------------------------------------------
const indexEntry = manifest['index.html']
if (!indexEntry?.file?.endsWith('.js')) {
  problems.push('manifest has no index.html JS entry')
}
const indexClosure = indexEntry ? closure('index.html') : []
const initialBytes = filesGzip(indexClosure)
if (initialBytes > BUDGETS.initial * KB) {
  problems.push(`initial JS ${kb(initialBytes)} kB gzip exceeds ${BUDGETS.initial} kB`)
}

const htmlFile = path.join(DIST, 'index.html')
const htmlBytes = existsSync(htmlFile) ? gzipBytes(htmlFile) : 0
if (htmlBytes > BUDGETS.html * KB) {
  problems.push(`index.html ${kb(htmlBytes)} kB gzip exceeds ${BUDGETS.html} kB`)
}

// ---------------------------------------------------------------------------
// Route architecture: parse the router's lazy `/tools/*` imports so future
// batches are covered automatically.
// ---------------------------------------------------------------------------
const routerSource = readFileSync(path.resolve(ROOT, 'src/router/index.ts'), 'utf8')
const toolRouteSources = [
  ...new Set(
    [...routerSource.matchAll(/import\('\.\.\/\.\.\/(sub\/[^']+\.vue)'\)/g)].map((match) => match[1]),
  ),
]

if (toolRouteSources.length === 0) {
  problems.push('could not discover any lazy tool routes from src/router/index.ts')
}

function resolveRouteEntry(source) {
  const direct = manifest[source]
  if (direct?.file?.endsWith('.js')) return { key: source, entry: direct }
  // Some manualChunks-shared views (currently collage) are exposed under a
  // chunk-key alias in the manifest instead of their source filename.
  const base = path.basename(source, '.vue')
  const matches = Object.entries(manifest).filter(
    ([, value]) =>
      value.isDynamicEntry &&
      value.file?.endsWith('.js') &&
      (value.name === base || value.file.includes(`/${base}-`)),
  )
  if (matches.length === 1) return { key: matches[0][0], entry: matches[0][1] }
  return null
}

function routeFamily(source) {
  if (source.includes('/batch-image-collage/')) return 'collage'
  if (source.includes('/document-photo-resizer/') || source.includes('/social-avatar-maker/')) return 'fit'
  return 'toolkit'
}

function routeTier(source) {
  if (source.includes('/batch-image-collage/')) return 'collageRoute'
  if (source.includes('/document-photo-resizer/') || source.includes('/social-avatar-maker/')) return 'fitRoute'
  return 'toolkitRoute'
}

function isReexportOnlyChunk(file) {
  let rest = readFileSync(path.join(DIST, file), 'utf8')
  // Remove import declarations and re-export facades; a 112-byte re-export shell
  // leaves nothing behind.
  rest = rest
    .replace(/\bimport\s*(?:[^;]*?)\bfrom\s*["'][^"']+["']\s*;?/g, '')
    .replace(/\bimport\s*["'][^"']+["']\s*;?/g, '')
    .replace(/\bexport\s*\{[^}]*\}\s*(?:from\s*["'][^"']+["'])?\s*;?/g, '')
    .replace(/\bexport\s*\*\s*from\s*["'][^"']+["']\s*;?/g, '')
    .trim()
  return rest.length < 80
}

const routes = []
for (const source of toolRouteSources) {
  const resolved = resolveRouteEntry(source)
  if (!resolved) {
    problems.push(`route ${source} has no JS entry in dist/.vite/manifest.json`)
    continue
  }
  const routeFiles = closure(resolved.key)
  const ownFile = resolved.entry.file
  const ownBytes = gz(ownFile)
  const pageFiles = new Set([...indexClosure, ...routeFiles])
  const pageBytes = filesGzip(pageFiles)
  const tier = routeTier(source)
  routes.push({
    source,
    key: resolved.key,
    entry: resolved.entry,
    ownFile,
    ownBytes,
    routeFiles,
    pageFiles: [...pageFiles],
    pageBytes,
    tier,
    family: routeFamily(source),
  })
  if (!resolved.entry.isDynamicEntry) {
    problems.push(`${source} is not a dynamic entry (route code was eagerly bundled)`)
  }
  if (indexClosure.includes(ownFile)) {
    problems.push(`${source} entry ${ownFile} is part of the initial closure`)
  }
  if (ownBytes < MIN_ROUTE_OWN_GZIP_BYTES) {
    problems.push(`${source} own chunk ${ownFile} is only ${ownBytes} bytes gzip (min ${MIN_ROUTE_OWN_GZIP_BYTES})`)
  }
  if (isReexportOnlyChunk(ownFile)) {
    problems.push(`${source} own chunk ${ownFile} is a re-export-only shell`)
  }
  if (pageBytes > BUDGETS[tier] * KB) {
    problems.push(
      `${source} actual page JS ${kb(pageBytes)} kB gzip exceeds ${tier} ${BUDGETS[tier]} kB`,
    )
  }
}

// Unique route entries + no route closure pulling another route's entry.
const entryOwner = new Map()
for (const route of routes) {
  if (entryOwner.has(route.ownFile)) {
    problems.push(`routes ${entryOwner.get(route.ownFile)} and ${route.source} share entry ${route.ownFile}`)
  } else {
    entryOwner.set(route.ownFile, route.source)
  }
}
for (const route of routes) {
  for (const file of route.routeFiles) {
    const owner = entryOwner.get(file)
    if (owner && owner !== route.source) {
      problems.push(`${route.source} static closure includes ${owner}'s entry chunk ${file}`)
    }
  }
}

// The index manifest must know every tool route as a dynamic import target.
const dynamicTargets = new Set()
for (const key of indexEntry?.dynamicImports ?? []) {
  const file = manifest[key]?.file
  if (file) dynamicTargets.add(file)
}
for (const route of routes) {
  if (!dynamicTargets.has(route.ownFile)) {
    problems.push(`${route.source} entry ${route.ownFile} is not listed in index.html dynamicImports`)
  }
}

// Public `/tools` (+ other public views in site-public) must not pull tools.
const sitePublic = findAsset(/^site-public-.*\.js$/)
let publicBytes = 0
if (!sitePublic) {
  problems.push('site-public chunk not found (site-public-*.js)')
} else {
  const publicEntry = Object.entries(manifest).find(([, value]) => value.file === `assets/${sitePublic.name}`)
  const publicClosure = publicEntry
    ? [...new Set([...indexClosure, ...closure(publicEntry[0])])]
    : [...new Set([...indexClosure, `assets/${sitePublic.name}`])]
  publicBytes = filesGzip(publicClosure)
  if (publicBytes > BUDGETS.publicRoute * KB) {
    problems.push(`public route JS ${kb(publicBytes)} kB gzip exceeds publicRoute ${BUDGETS.publicRoute} kB`)
  }
  for (const route of routes) {
    if (publicClosure.includes(route.ownFile)) {
      problems.push(`public/site-public closure includes tool entry ${route.ownFile} (${route.source})`)
    }
  }
  for (const file of new Set(indexClosure)) {
    if (file !== `assets/${sitePublic.name}`) continue
    problems.push('site-public chunk is part of the initial closure')
  }
}

// Shared chunks: never a route entry, never shared across unrelated families
// unless explicitly reviewed. Shared toolkit infrastructure/algorithms inside
// the toolkit family are allowed and reported.
const fileRouteUsers = new Map()
for (const route of routes) {
  for (const file of route.routeFiles) {
    if (indexClosure.includes(file)) continue
    if (!fileRouteUsers.has(file)) fileRouteUsers.set(file, [])
    fileRouteUsers.get(file).push(route)
  }
}
const sharedFiles = []
const crossFamilyShared = []
for (const [file, users] of fileRouteUsers) {
  if (users.length < 2) continue
  if (entryOwner.has(file)) {
    problems.push(`shared chunk ${file} is a route entry chunk`)
  }
  const families = new Set(users.map((route) => route.family))
  const item = {
    file,
    bytes: gz(file),
    users: users.length,
    families: [...families],
  }
  sharedFiles.push(item)
  if (families.size > 1) {
    crossFamilyShared.push(item)
    problems.push(
      `cross-family shared chunk ${file} is loaded by unrelated route families (${item.families.join(', ')}); ` +
        'keep only real shared infra in vendor or add an explicit reviewed allowlist entry',
    )
  }
}
sharedFiles.sort((a, b) => b.bytes - a.bytes)

// ---------------------------------------------------------------------------
// Static Color Tone tool + all shipped JS total (no unmetered JS anywhere)
// ---------------------------------------------------------------------------
const colorToneDir = path.join(DIST, 'tools', 'color-tone')
let colorToneBytes = 0
function walkJs(directory) {
  const found = []
  if (!existsSync(directory)) return found
  for (const name of readdirSync(directory)) {
    const full = path.join(directory, name)
    const info = statSync(full)
    if (info.isDirectory()) found.push(...walkJs(full))
    else if (name.endsWith('.js')) found.push(full)
  }
  return found
}
if (!existsSync(colorToneDir)) {
  problems.push('dist/tools/color-tone is missing')
} else {
  const colorToneJs = walkJs(colorToneDir)
  if (colorToneJs.length === 0) problems.push('dist/tools/color-tone has no JS')
  colorToneBytes = colorToneJs.reduce((sum, file) => sum + gzipBytes(file), 0)
  if (colorToneBytes > BUDGETS.colorTone * KB) {
    problems.push(`color-tone static JS ${kb(colorToneBytes)} kB gzip exceeds colorTone ${BUDGETS.colorTone} kB`)
  }
}

const allDistJs = walkJs(DIST)
const totalBytes = allDistJs.reduce((sum, file) => sum + gzipBytes(file), 0)
const assetsBytes = allDistJs
  .filter((file) => path.dirname(file) === ASSETS)
  .reduce((sum, file) => sum + gzipBytes(file), 0)
if (totalBytes > BUDGETS.total100 * KB) {
  problems.push(`all shipped JS ${kb(totalBytes)} kB gzip exceeds frozen 100-tool total ${BUDGETS.total100} kB`)
}

// Font budget (unchanged): a single oversized font is how 394 kB of icons slipped in.
const FONT_BUDGET_KB = 32
for (const name of existsSync(ASSETS) ? readdirSync(ASSETS) : []) {
  if (!name.endsWith('.woff2')) continue
  const sizeKb = statSync(path.join(ASSETS, name)).size / 1024
  if (sizeKb > FONT_BUDGET_KB) {
    problems.push(`font ${name} is ${sizeKb.toFixed(1)} kB (budget ${FONT_BUDGET_KB} kB)`)
  }
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------
const tierStats = new Map()
for (const route of routes) {
  const current = tierStats.get(route.tier) ?? { count: 0, max: null }
  current.count += 1
  if (!current.max || route.pageBytes > current.max.pageBytes) current.max = route
  tierStats.set(route.tier, current)
}
const ownSorted = routes.map((route) => route.ownBytes).sort((a, b) => a - b)
const medianOwn = ownSorted.length ? ownSorted[Math.floor(ownSorted.length / 2)] : 0

console.log(
  `bundle: main ${main ? kb(main.bytes) : '?'} kB gzip (budget ${BUDGETS.main}), ` +
    `collage ${collage ? kb(collage.bytes) : '?'} kB gzip (budget ${BUDGETS.collage}), ` +
    `image-fit workbench ${imageFitWorkbench ? kb(imageFitWorkbench.bytes) : '?'} kB gzip ` +
    `(budget ${BUDGETS.imageFitWorkbench}), ` +
    `document ${documentPhoto ? kb(documentPhoto.bytes) : '?'} kB / ` +
    `avatar ${socialAvatar ? kb(socialAvatar.bytes) : '?'} kB, ` +
    `initial ${kb(initialBytes)} kB (budget ${BUDGETS.initial}), ` +
    `html ${kb(htmlBytes)} kB (budget ${BUDGETS.html})`,
)
console.log(
  `routes: ${routes.length} independent tool routes; own chunk median ${medianOwn} B gzip ` +
    `(min ${ownSorted[0] ?? 0}, max ${ownSorted.at(-1) ?? 0}); ` +
    [...tierStats.entries()]
      .map(([tier, stats]) => `${tier} max ${kb(stats.max?.pageBytes ?? 0)}/${BUDGETS[tier]} kB (${stats.max?.source.split('/')[1] ?? '?'})`)
      .join(', '),
)
console.log(
  `closure: /tools ${kb(publicBytes)} kB (budget ${BUDGETS.publicRoute}); ` +
    `shared chunks across tool routes ${sharedFiles.length} (` +
    `${kb(sharedFiles.reduce((sum, item) => sum + item.bytes, 0))} kB gzip); ` +
    `cross-family shared ${crossFamilyShared.length}`,
)
console.log(
  `total: assets ${kb(assetsBytes)} kB + color-tone ${kb(colorToneBytes)} kB + other shipped JS ` +
    `${kb(totalBytes - assetsBytes - colorToneBytes)} kB = ${kb(totalBytes)} kB gzip ` +
    `(frozen 100-tool budget ${BUDGETS.total100} kB = ${BUDGETS.total100 * KB} bytes)`,
)

if (process.argv.includes('--verbose')) {
  for (const route of [...routes].sort((a, b) => b.pageBytes - a.pageBytes)) {
    console.log(
      `  ${String(route.pageBytes).padStart(7)} B page / ${String(route.ownBytes).padStart(5)} B own  ` +
        `${route.tier.padEnd(13)} ${route.source}`,
    )
  }
}

if (problems.length > 0) {
  console.error('check-bundle: FAILED')
  for (const problem of problems) console.error(`  - ${problem}`)
  process.exit(1)
}

console.log('check-bundle: OK')
