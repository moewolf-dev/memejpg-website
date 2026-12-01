/**
 * Post-build assertions (O-08).
 *
 * Cloudflare Pages only reads `_redirects` / `_headers` from the *output*
 * directory, and the service worker only works if it ships at the origin root.
 * These are cheap checks that would otherwise fail silently in production.
 */

import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')

const problems = []

function requireFile(relative, predicate, message) {
  const file = path.join(dist, relative)
  if (!existsSync(file)) {
    problems.push(`missing dist/${relative}`)
    return
  }
  if (predicate && !predicate(readFileSync(file, 'utf8'))) {
    problems.push(message)
  }
}

requireFile('_headers', (text) => text.includes('/sw.js'), 'dist/_headers lost the /sw.js rule')
requireFile(
  '_redirects',
  (text) => text.includes('/index.html'),
  'dist/_redirects lost the SPA fallback',
)
requireFile('sw.js', (text) => text.includes('memejpg-collage-'), 'dist/sw.js looks wrong')
requireFile('sw-manifest.json', (text) => text.includes('assets/index-'), 'dist/sw-manifest.json has no assets')

requireFile(
  'sitemap.xml',
  (text) => text.includes('/tools/batch-image-collage'),
  'dist/sitemap.xml is missing the collage tool entry',
)

const index = path.join(dist, 'index.html')
if (!existsSync(index)) problems.push('missing dist/index.html')

// `_headers` must not let the worker itself be cached.
const headers = existsSync(path.join(dist, '_headers')) ? readFileSync(path.join(dist, '_headers'), 'utf8') : ''
const swBlock = headers.split(/\n\n/).find((block) => block.trim().startsWith('/sw.js'))
if (swBlock && !/no-store|no-cache/i.test(swBlock)) problems.push('sw.js is cacheable per _headers')

if (problems.length > 0) {
  console.error('verify-dist failed:')
  for (const problem of problems) console.error(`  - ${problem}`)
  process.exit(1)
}

console.log('verify-dist: OK (headers, redirects, service worker, manifest)')
