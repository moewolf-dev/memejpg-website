/**
 * Post-build assertions (O-08).
 *
 * Cloudflare Pages only reads `_redirects` / `_headers` from the *output*
 * directory, and the service worker only works if it ships at the origin root.
 * These are cheap checks that would otherwise fail silently in production.
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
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
requireFile(
  'sw-manifest.json',
  (text) => {
    try {
      const manifest = JSON.parse(text)
      if (manifest?.version !== 2) return false
      const isAssetList = (list) =>
        Array.isArray(list) &&
        list.length > 0 &&
        list.every((file) => typeof file === 'string' && /^assets\/[A-Za-z0-9._-]+$/.test(file)) &&
        new Set(list).size === list.length &&
        list.every((file, index) => index === 0 || list[index - 1] < file)
      if (!isAssetList(manifest.root) || !isAssetList(manifest.collage) || !isAssetList(manifest.assets)) {
        return false
      }
      if (manifest.root.length > 8 || manifest.collage.length > 12 || manifest.assets.length > 20) return false
      const expectedAssets = [...new Set([...manifest.root, ...manifest.collage])].sort()
      if (JSON.stringify(expectedAssets) !== JSON.stringify(manifest.assets)) return false
      const has = (list, pattern) => list.some((file) => pattern.test(file))
      if (
        !has(manifest.root, /^assets\/index-.*\.js$/) ||
        !has(manifest.root, /^assets\/index-.*\.css$/) ||
        !has(manifest.root, /^assets\/vendor-.*\.js$/) ||
        !has(manifest.root, /^assets\/vendor-.*\.css$/) ||
        !has(manifest.root, /^assets\/.*\.woff2$/)
      ) {
        return false
      }
      if (
        !has(manifest.collage, /^assets\/ImageCollageView-.*\.js$/) ||
        !has(manifest.collage, /^assets\/ImageCollageView-.*\.css$/) ||
        !has(manifest.collage, /^assets\/PresetPicker-.*\.js$/) ||
        !has(manifest.collage, /^assets\/DiagnosticsPanel-.*\.js$/) ||
        !has(manifest.collage, /^assets\/DiagnosticsPanel-.*\.css$/) ||
        !has(manifest.collage, /^assets\/ToolFaq-.*\.js$/)
      ) {
        return false
      }
      const forbidden =
        /(?:ImageFitWorkbench|site-public|window-api|AnimationSettings|AutomationDialog|\/apng-|\/gif-|ToolkitB14Workbench|View-[A-Za-z0-9_-]+\.js$)/i
      if (manifest.assets.some((file) => forbidden.test(file) && !file.includes('ImageCollageView-'))) return false
      return true
    } catch {
      return false
    }
  },
  'dist/sw-manifest.json is not the minimal root+collage offline precache manifest (v2)',
)
requireFile(
  'tools/color-tone/index.html',
  (text) => text.includes('/tools/color-tone/assets/'),
  'dist/tools/color-tone/index.html is missing its base-prefixed assets',
)
requireFile(
  'docs-i18n.json',
  (text) => {
    try {
      const packed = JSON.parse(text)
      if (typeof packed?.keys !== 'string' || typeof packed?.values !== 'string') return false
      const keys = packed.keys.split(']')
      const rows = packed.values.split('|')
      return (
        ['docs.title', 'docs.subtitle', 'docs.search', 'docs.collage.title'].every((key) => keys.includes(key)) &&
        rows.length === 8 &&
        rows.every((row) => row.split('[').length === keys.length)
      )
    } catch {
      return false
    }
  },
  'dist/docs-i18n.json is missing or malformed (lazy /docs copy)',
)

requireFile(
  'sitemap.xml',
  (text) => text.includes('/tools/batch-image-collage'),
  'dist/sitemap.xml is missing the collage tool entry',
)
requireFile(
  'sitemap.xml',
  (text) =>
    text.includes('/tools/document-photo-resizer') &&
    text.includes('/tools/social-avatar-maker') &&
    text.includes('/tools/color-tone') &&
    text.includes('/tools/exif-cleaner') &&
    text.includes('/tools/trim-image-borders') &&
    text.includes('/tools/image-diff') &&
    text.includes('/tools/image-size-report') &&
    text.includes('/tools/nine-grid-slice') &&
    text.includes('/tools/colorblind-sim') &&
    text.includes('/tools/region-mosaic') &&
    text.includes('/tools/palette-css') &&
    text.includes('/tools/blurhash') &&
    text.includes('/tools/icc-viewer') &&
    text.includes('/tools/color-replace') &&
    text.includes('/tools/animation-frames') &&
    text.includes('/tools/extract-thumbnail') &&
    text.includes('/tools/histogram-view') &&
    text.includes('/tools/watermark') &&
    text.includes('/tools/metadata-compare') &&
    text.includes('/tools/unsharp-mask') &&
    text.includes('/tools/chroma-key') &&
    text.includes('/tools/exif-rename') &&
    text.includes('/tools/long-image-slice') &&
    text.includes('/tools/rgb-split') &&
    text.includes('/tools/magic-format-detect') &&
    text.includes('/tools/flatten-background') &&
    text.includes('/tools/pixel-nearest') &&
    text.includes('/tools/circle-crop') &&
    text.includes('/tools/threshold') &&
    text.includes('/tools/color-picker-contrast') &&
    text.includes('/tools/exif-copyright') &&
    text.includes('/tools/batch-flip') &&
    text.includes('/tools/normal-map') &&
    text.includes('/tools/add-border') &&
    text.includes('/tools/duotone') &&
    text.includes('/tools/alpha-extract') &&
    text.includes('/tools/color-correct') &&
    text.includes('/tools/pwa-icons') &&
    text.includes('/tools/blank-detect') &&
    text.includes('/tools/blend-modes') &&
    text.includes('/tools/sprite-split') &&
    text.includes('/tools/blur-detect') &&
    text.includes('/tools/sprite-pack') &&
    text.includes('/tools/exposure-detect') &&
    text.includes('/tools/scale-measure') &&
    text.includes('/tools/percent-crop') &&
    text.includes('/tools/rotate-expand') &&
    text.includes('/tools/mask-coverage') &&
    text.includes('/tools/median-denoise') &&
    text.includes('/tools/alpha-mask') &&
    text.includes('/tools/histogram-equalize') &&
    text.includes('/tools/emboss') &&
    text.includes('/tools/connected-components') &&
    text.includes('/tools/dither') &&
    text.includes('/tools/clahe') &&
    text.includes('/tools/sha256-dedupe') &&
    text.includes('/tools/warp-polar') &&
    text.includes('/tools/cmyk-separation') &&
    text.includes('/tools/damaged-detect') &&
    text.includes('/tools/levels') &&
    text.includes('/tools/defringe') &&
    text.includes('/tools/template-match') &&
    text.includes('/tools/edge-detect') &&
    text.includes('/tools/alpha-shadow') &&
    text.includes('/tools/ssim') &&
    text.includes('/tools/perspective-straighten') &&
    text.includes('/tools/mask-composite') &&
    text.includes('/tools/phash-group') &&
    text.includes('/tools/responsive-pack') &&
    text.includes('/tools/deskew') &&
    text.includes('/tools/posterize') &&
    text.includes('/tools/multipage-tiff') &&
    text.includes('/tools/oil-paint') &&
    text.includes('/tools/reflection') &&
    text.includes('/tools/images-to-pdf') &&
    text.includes('/tools/alpha-feather') &&
    text.includes('/tools/adaptive-threshold') &&
    text.includes('/tools/tiff-split') &&
    text.includes('/tools/motion-blur') &&
    text.includes('/tools/sketch') &&
    text.includes('/tools/png-palette-quantize') &&
    text.includes('/tools/frames-to-gif') &&
    text.includes('/tools/pixel-grid') &&
    text.includes('/tools/png-lossless-optimize') &&
    text.includes('/tools/blur-background') &&
    text.includes('/tools/gaussian-blur') &&
    text.includes('/tools/gif-edit') &&
    text.includes('/tools/vector-trace') &&
    text.includes('/tools/thumbhash') &&
    text.includes('/tools/svg-rasterize') &&
    text.includes('/tools/svg-optimize') &&
    text.includes('/tools/date-stamp') &&
    text.includes('/tools/channel-merge') &&
    text.includes('/docs'),
  'dist/sitemap.xml is missing an in-site image tool or docs entry',
)

const index = path.join(dist, 'index.html')
if (!existsSync(index)) problems.push('missing dist/index.html')

// `_headers` must not let the worker itself be cached.
const headers = existsSync(path.join(dist, '_headers')) ? readFileSync(path.join(dist, '_headers'), 'utf8') : ''
const swBlock = headers.split(/\n\n/).find((block) => block.trim().startsWith('/sw.js'))
if (swBlock && !/no-store|no-cache/i.test(swBlock)) problems.push('sw.js is cacheable per _headers')

/**
 * A-14 / O-08: hosting limits, recorded from
 * https://developers.cloudflare.com/pages/platform/limits/ (read 2026-12-02).
 *
 * The point is not to be close to them, but to notice if a future change (a new
 * asset, a larger fixture copied into public/) moves us toward one.
 */
const PAGES_LIMITS = {
  files: 20_000, // Free plan; paid plans allow 100,000
  fileBytes: 25 * 1024 * 1024,
  headerRules: 100,
  headerLineChars: 2_000,
  redirectRules: 2_100, // 2,000 static + 100 dynamic
  redirectLineChars: 1_000,
}

function walk(directory) {
  const entries = []
  for (const name of readdirSync(directory)) {
    const full = path.join(directory, name)
    const info = statSync(full)
    if (info.isDirectory()) entries.push(...walk(full))
    else entries.push({ full, size: info.size })
  }
  return entries
}

const files = walk(dist)
const largest = files.reduce((max, file) => (file.size > max.size ? file : max), { full: '', size: 0 })

if (files.length > PAGES_LIMITS.files) {
  problems.push(`dist has ${files.length} files, over the Pages limit of ${PAGES_LIMITS.files}`)
}
if (largest.size > PAGES_LIMITS.fileBytes) {
  problems.push(
    `dist/${path.relative(dist, largest.full)} is ${(largest.size / 1024 / 1024).toFixed(1)} MiB, over the 25 MiB per-file limit`,
  )
}

const headerRules = headers
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line !== '' && !line.startsWith('#') && !line.startsWith(' ')).length
if (headerRules > PAGES_LIMITS.headerRules) {
  problems.push(`_headers has ${headerRules} rules, over the limit of ${PAGES_LIMITS.headerRules}`)
}
const longestHeader = Math.max(0, ...headers.split('\n').map((line) => line.length))
if (longestHeader > PAGES_LIMITS.headerLineChars) {
  problems.push(`_headers has a ${longestHeader}-character line, over ${PAGES_LIMITS.headerLineChars}`)
}

const redirects = existsSync(path.join(dist, '_redirects')) ? readFileSync(path.join(dist, '_redirects'), 'utf8') : ''
const redirectRules = redirects
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line !== '' && !line.startsWith('#')).length
if (redirectRules > PAGES_LIMITS.redirectRules) {
  problems.push(`_redirects has ${redirectRules} rules, over the limit of ${PAGES_LIMITS.redirectRules}`)
}
const longestRedirect = Math.max(0, ...redirects.split('\n').map((line) => line.length))
if (longestRedirect > PAGES_LIMITS.redirectLineChars) {
  problems.push(`_redirects has a ${longestRedirect}-character line, over ${PAGES_LIMITS.redirectLineChars}`)
}

if (problems.length > 0) {
  console.error('verify-dist failed:')
  for (const problem of problems) console.error(`  - ${problem}`)
  process.exit(1)
}

console.log(
  `deploy size: ${files.length} files (limit ${PAGES_LIMITS.files}), ` +
    `largest ${(largest.size / 1024).toFixed(0)} kB (limit 25 MiB), ` +
    `headers ${headerRules} rules, redirects ${redirectRules} rules`,
)
console.log('verify-dist: OK (headers, redirects, service worker, manifest, hosting limits)')
