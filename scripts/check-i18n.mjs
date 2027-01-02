/**
 * i18n parity checker (B-19 / K-38).
 *
 * Runs in plain Node against `messages.ts` so it can be a CI gate without
 * bootstrapping Vite. Fails on:
 * - missing or extra keys in any locale,
 * - placeholder mismatches ({count}, {pixels}, ...),
 * - empty strings,
 * - values that are still English in a non-English locale (allowlist below).
 */

import { readFileSync } from 'node:fs'

import { COLLAGE_LOCALES, collageMessages } from '../sub/batch-image-collage/i18n/messages.ts'
import { IMAGE_FIT_LOCALES, imageFitMessages } from '../sub/image-fit-tools/i18n/messages.ts'
import { DOCUMENT_PHOTO_LOCALES, documentPhotoMessages } from '../sub/document-photo-resizer/i18n/messages.ts'
import { SOCIAL_AVATAR_LOCALES, socialAvatarMessages } from '../sub/social-avatar-maker/i18n/messages.ts'
import { IMAGE_TOOLKIT_LOCALES, imageToolkitMessages } from '../sub/image-toolkit/i18n/messages.ts'
import { DOCS_LOCALES, docsMessages } from '../src/docs/messages.ts'
import { SITE_CATALOG } from '../src/locales/catalog.ts'
import { DOCS_CATALOG } from '../src/docs/catalog.ts'
import { CATALOG as COLLAGE_CATALOG } from '../sub/batch-image-collage/i18n/catalog.ts'
import { DOCUMENT_PHOTO_CATALOG } from '../sub/document-photo-resizer/i18n/catalog.ts'
import { IMAGE_FIT_CATALOG } from '../sub/image-fit-tools/i18n/catalog.ts'
import { IMAGE_TOOLKIT_CATALOG } from '../sub/image-toolkit/i18n/catalog.ts'
import { SOCIAL_AVATAR_CATALOG } from '../sub/social-avatar-maker/i18n/catalog.ts'
import { edgeB28Catalog } from '../sub/edge-detect/i18n.ts'
import { shadowB28Catalog } from '../sub/alpha-shadow/i18n.ts'
import { ssimB28Catalog } from '../sub/ssim/i18n.ts'
import { straightenB29Catalog } from '../sub/perspective-straighten/i18n.ts'
import { maskCompositeB29Catalog } from '../sub/mask-composite/i18n.ts'
import { phashB29Catalog } from '../sub/phash-group/i18n.ts'
import { responsiveB30Catalog } from '../sub/responsive-pack/i18n.ts'
import { deskewB30Catalog } from '../sub/deskew/i18n.ts'
import { posterizeB30Catalog } from '../sub/posterize/i18n.ts'
import { multipageTiffB31Catalog } from '../sub/multipage-tiff/i18n.ts'
import { oilPaintB31Catalog } from '../sub/oil-paint/i18n.ts'
import { reflectionB31Catalog } from '../sub/reflection/i18n.ts'
import { imagesToPdfB32Catalog } from '../sub/images-to-pdf/i18n.ts'
import { alphaFeatherB32Catalog } from '../sub/alpha-feather/i18n.ts'
import { adaptiveThresholdB32Catalog } from '../sub/adaptive-threshold/i18n.ts'
import { tiffSplitB33Catalog } from '../sub/tiff-split/i18n.ts'
import { motionBlurB33Catalog } from '../sub/motion-blur/i18n.ts'
import { sketchB33Catalog } from '../sub/sketch/i18n.ts'
import { pngPaletteQuantizeB34Catalog } from '../sub/png-palette-quantize/i18n.ts'
import { framesToGifB34Catalog } from '../sub/frames-to-gif/i18n.ts'
import { pixelGridB34Catalog } from '../sub/pixel-grid/i18n.ts'
import { pngLosslessOptimizeB35Catalog } from '../sub/png-lossless-optimize/i18n.ts'
import { blurBackgroundB35Catalog } from '../sub/blur-background/i18n.ts'
import { gaussianBlurB35Catalog } from '../sub/gaussian-blur/i18n.ts'
import { gifEditB36Catalog } from '../sub/gif-edit/i18n.ts'
import { vectorTraceB36Catalog } from '../sub/vector-trace/i18n.ts'
import { thumbhashB36Catalog } from '../sub/thumbhash/i18n.ts'
import { svgRasterizeB37Catalog } from '../sub/svg-rasterize/i18n.ts'
import { svgOptimizeB37Catalog } from '../sub/svg-optimize/i18n.ts'
import { dateStampB37Catalog } from '../sub/date-stamp/i18n.ts'
import { validatePackedCatalog } from '../sub/image-fit-tools/i18n/packed.ts'

import { expandFitCatalog, FIT_LOCALES } from '../sub/image-fit-tools/i18n/base.ts'

const SITE_LOCALES = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de']
const expandB28 = (catalog) => Object.fromEntries(FIT_LOCALES.map((locale) => [locale, expandFitCatalog(catalog, locale)]))
const edgeB28Messages = expandB28(edgeB28Catalog)
const shadowB28Messages = expandB28(shadowB28Catalog)
const ssimB28Messages = expandB28(ssimB28Catalog)
const straightenB29Messages = expandB28(straightenB29Catalog)
const maskCompositeB29Messages = expandB28(maskCompositeB29Catalog)
const phashB29Messages = expandB28(phashB29Catalog)
const responsiveB30Messages = expandB28(responsiveB30Catalog)
const deskewB30Messages = expandB28(deskewB30Catalog)
const posterizeB30Messages = expandB28(posterizeB30Catalog)
const multipageTiffB31Messages = expandB28(multipageTiffB31Catalog)
const oilPaintB31Messages = expandB28(oilPaintB31Catalog)
const reflectionB31Messages = expandB28(reflectionB31Catalog)
const imagesToPdfB32Messages = expandB28(imagesToPdfB32Catalog)
const alphaFeatherB32Messages = expandB28(alphaFeatherB32Catalog)
const adaptiveThresholdB32Messages = expandB28(adaptiveThresholdB32Catalog)
const tiffSplitB33Messages = expandB28(tiffSplitB33Catalog)
const motionBlurB33Messages = expandB28(motionBlurB33Catalog)
const sketchB33Messages = expandB28(sketchB33Catalog)
const pngPaletteQuantizeB34Messages = expandB28(pngPaletteQuantizeB34Catalog)
const framesToGifB34Messages = expandB28(framesToGifB34Catalog)
const pixelGridB34Messages = expandB28(pixelGridB34Catalog)
const pngLosslessOptimizeB35Messages = expandB28(pngLosslessOptimizeB35Catalog)
const blurBackgroundB35Messages = expandB28(blurBackgroundB35Catalog)
const gaussianBlurB35Messages = expandB28(gaussianBlurB35Catalog)
const gifEditB36Messages = expandB28(gifEditB36Catalog)
const vectorTraceB36Messages = expandB28(vectorTraceB36Catalog)
const thumbhashB36Messages = expandB28(thumbhashB36Catalog)
const svgRasterizeB37Messages = expandB28(svgRasterizeB37Catalog)
const svgOptimizeB37Messages = expandB28(svgOptimizeB37Catalog)
const dateStampB37Messages = expandB28(dateStampB37Catalog)

/** Brand and format names legitimately stay as-is in every locale. */
const LEFT_OVER_ALLOWLIST = new Set([
  'PNG',
  'JPEG',
  'WebP',
  'ZIP',
  'MemeJPG',
  'Playwright',
  'AI',
  'ZIP をダウンロード',
  // Metadata acronyms that are intentionally identical in every language.
  'EXIF',
  'GPS',
  'XMP',
  'IPTC',
  'ICC',
])

/**
 * True cognates: the correct translation is literally the same word as English.
 * Listed per locale+key so the "still English" check keeps catching real misses.
 */
const COGNATE_ALLOWLIST = new Set([
  'fr:collage.layouts.shapeTriangle', // Triangle
  'fr:collage.layout.count', // {count} images
  'fr:collage.output.none', // Transparent
  'fr:collage.output.format', // Format
  'de:collage.layout.title', // Layout
  'de:collage.output.none', // Transparent
  'de:collage.output.format', // Format
  'fr:collage.output.spec.source', // Source
  'es:collage.input.sortModes.natural', // Natural
  'de:collage.input.sortModes.name', // Name
  // Product/technical labels intentionally kept as the English acronym/label.
  'zh:imageFit.automation.open',
  'es:straighten.manual', // manual
])

/** Platform names are proper nouns, so they are identical in every locale. */
const BRAND_VALUES = new Set([
  'Instagram', 'Instagram HD', 'Facebook', 'X', 'LinkedIn', 'YouTube', 'TikTok',
  'WhatsApp', 'Telegram', 'Discord', 'Pinterest', 'Reddit', 'Snapchat', 'Threads',
  'WeChat', 'Weibo', 'Douyin', 'Bilibili', 'GitHub', 'Twitch', 'Bluesky', 'Spotify',
])

/**
 * True when the only words left after removing placeholders/numbers/symbols are
 * units or brands. Examples: "{width} × {height} mm", "35 × 45 mm (ICAO)".
 */
function isUnitOrBrandValue(value) {
  const compact = value.trim()
  if (BRAND_VALUES.has(compact)) return true
  const tokens = compact
    .replace(/\{\w+\}/g, ' ')
    .replace(/[\p{P}\p{S}\d]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
  if (tokens.length === 0) return true
  const units = new Set(['px', 'mm', 'dpi', 'ppi', 'ppp', 'icao', 'png', 'jpeg', 'webp', 'zip', 'mcp', 'api', 'hd'])
  return tokens.every((token) => units.has(token.toLowerCase()) || BRAND_VALUES.has(token))
}

/** Values that are correct as-is in every locale: brands, platforms, chip names. */
const SITE_ALLOWED_VALUES = new Set([
  'GitHub', 'Twitter', 'Windows', 'macOS', 'Linux', 'Apple Silicon', 'Apple Silicon (M1/M2/M3)', 'ARM64', 'Intel', 'x64',
  // True cognates (the word really is spelled the same in that language).
  'Blog', 'Status', 'Product', 'Version', 'Portable', 'Universal', 'Actions', 'Home',
])

const PLACEHOLDER = /\{(\w+)\}/g

function flatten(value, prefix = '', out = new Map()) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const [key, child] of Object.entries(value)) {
      flatten(child, prefix === '' ? key : `${prefix}.${key}`, out)
    }
    return out
  }
  out.set(prefix, String(value))
  return out
}

function placeholders(text) {
  return new Set(Array.from(text.matchAll(PLACEHOLDER), (match) => match[1]))
}

const problems = []


/** Same parity rules for any { locale: tree } dictionary. */
function checkDictionary(label, locales, trees) {
  const reference = flatten(trees.en)
  if (reference.size === 0) problems.push(`${label}: en has no message keys`)

  for (const locale of locales) {
    if (!trees[locale]) {
      problems.push(`${label}: missing locale "${locale}"`)
      continue
    }
    const flat = flatten(trees[locale])

    for (const key of reference.keys()) {
      if (!flat.has(key)) problems.push(`${label}/${locale}: missing key "${key}"`)
    }
    for (const key of flat.keys()) {
      if (!reference.has(key)) problems.push(`${label}/${locale}: extra key "${key}"`)
    }

    for (const [key, text] of flat) {
      if (text.trim() === '') {
        problems.push(`${label}/${locale}: empty value for "${key}"`)
        continue
      }
      const expected = placeholders(reference.get(key) ?? '')
      const actual = placeholders(text)
      if (expected.size !== actual.size || [...expected].some((name) => !actual.has(name))) {
        problems.push(
          `${label}/${locale}: placeholder mismatch for "${key}" (expected ${[...expected].join(', ') || 'none'}, got ${[...actual].join(', ') || 'none'})`,
        )
      }
      const cognate = COGNATE_ALLOWLIST.has(`${locale}:${key}`)
      if (
        locale !== 'en' &&
        !cognate &&
        !isUnitOrBrandValue(text) &&
        LEFT_OVER_ALLOWLIST.has(text.trim()) === false &&
        SITE_ALLOWED_VALUES.has(text.trim()) === false
      ) {
        const english = reference.get(key)
        if (english !== undefined && text === english && /[A-Za-z]/.test(text) && text.length > 3) {
          problems.push(`${label}/${locale}: "${key}" is still the English text`)
        }
      }
    }
  }
  return reference.size
}

const toolDictionaries = [
  ['collage', COLLAGE_LOCALES, collageMessages],
  ['imageFit', IMAGE_FIT_LOCALES, imageFitMessages],
  ['documentPhoto', DOCUMENT_PHOTO_LOCALES, documentPhotoMessages],
  ['socialAvatar', SOCIAL_AVATAR_LOCALES, socialAvatarMessages],
  ['imageToolkit', IMAGE_TOOLKIT_LOCALES, imageToolkitMessages],
  ['edgeB28', FIT_LOCALES, edgeB28Messages],
  ['shadowB28', FIT_LOCALES, shadowB28Messages],
  ['ssimB28', FIT_LOCALES, ssimB28Messages],
  ['straightenB29', FIT_LOCALES, straightenB29Messages],
  ['maskCompositeB29', FIT_LOCALES, maskCompositeB29Messages],
  ['phashB29', FIT_LOCALES, phashB29Messages],
  ['responsiveB30', FIT_LOCALES, responsiveB30Messages],
  ['deskewB30', FIT_LOCALES, deskewB30Messages],
  ['posterizeB30', FIT_LOCALES, posterizeB30Messages],
  ['multipageTiffB31', FIT_LOCALES, multipageTiffB31Messages],
  ['oilPaintB31', FIT_LOCALES, oilPaintB31Messages],
  ['reflectionB31', FIT_LOCALES, reflectionB31Messages],
  ['imagesToPdfB32', FIT_LOCALES, imagesToPdfB32Messages],
  ['alphaFeatherB32', FIT_LOCALES, alphaFeatherB32Messages],
  ['adaptiveThresholdB32', FIT_LOCALES, adaptiveThresholdB32Messages],
  ['tiffSplitB33', FIT_LOCALES, tiffSplitB33Messages],
  ['motionBlurB33', FIT_LOCALES, motionBlurB33Messages],
  ['sketchB33', FIT_LOCALES, sketchB33Messages],
  ['pngPaletteQuantizeB34', FIT_LOCALES, pngPaletteQuantizeB34Messages],
  ['framesToGifB34', FIT_LOCALES, framesToGifB34Messages],
  ['pixelGridB34', FIT_LOCALES, pixelGridB34Messages],
  ['pngLosslessOptimizeB35', FIT_LOCALES, pngLosslessOptimizeB35Messages],
  ['blurBackgroundB35', FIT_LOCALES, blurBackgroundB35Messages],
  ['gaussianBlurB35', FIT_LOCALES, gaussianBlurB35Messages],
  ['gifEditB36', FIT_LOCALES, gifEditB36Messages],
  ['vectorTraceB36', FIT_LOCALES, vectorTraceB36Messages],
  ['thumbhashB36', FIT_LOCALES, thumbhashB36Messages],
  ['svgRasterizeB37', FIT_LOCALES, svgRasterizeB37Messages],
  ['svgOptimizeB37', FIT_LOCALES, svgOptimizeB37Messages],
  ['dateStampB37', FIT_LOCALES, dateStampB37Messages],
  ['docs', DOCS_LOCALES, docsMessages],
]

const toolSummaries = []
for (const [label, locales, trees] of toolDictionaries) {
  const reference = flatten(trees.en)
  if (reference.size === 0) problems.push(`${label}: en has no message keys`)
  checkDictionary(`tool/${label}`, locales, trees)
  toolSummaries.push(`${label} ${locales.length}×${reference.size}`)
}

// --- site dictionaries: compact row catalog expanded for each locale -----------------
const siteTrees = Object.fromEntries(
  SITE_LOCALES.map((locale) => [locale, expandFitCatalog(SITE_CATALOG, locale)]),
)
const siteKeys = checkDictionary('site', SITE_LOCALES, siteTrees)
for (const [label, catalog] of [
  ['site', SITE_CATALOG],
  ['collage', COLLAGE_CATALOG],
  ['imageFit', IMAGE_FIT_CATALOG],
  ['documentPhoto', DOCUMENT_PHOTO_CATALOG],
  ['socialAvatar', SOCIAL_AVATAR_CATALOG],
  ['imageToolkit', IMAGE_TOOLKIT_CATALOG],
  ['edgeB28', edgeB28Catalog],
  ['shadowB28', shadowB28Catalog],
  ['ssimB28', ssimB28Catalog],
  ['straightenB29', straightenB29Catalog],
  ['maskCompositeB29', maskCompositeB29Catalog],
  ['phashB29', phashB29Catalog],
  ['responsiveB30', responsiveB30Catalog],
  ['deskewB30', deskewB30Catalog],
  ['posterizeB30', posterizeB30Catalog],
  ['multipageTiffB31', multipageTiffB31Catalog],
  ['oilPaintB31', oilPaintB31Catalog],
  ['reflectionB31', reflectionB31Catalog],
  ['imagesToPdfB32', imagesToPdfB32Catalog],
  ['alphaFeatherB32', alphaFeatherB32Catalog],
  ['adaptiveThresholdB32', adaptiveThresholdB32Catalog],
  ['tiffSplitB33', tiffSplitB33Catalog],
  ['motionBlurB33', motionBlurB33Catalog],
  ['sketchB33', sketchB33Catalog],
  ['pngPaletteQuantizeB34', pngPaletteQuantizeB34Catalog],
  ['framesToGifB34', framesToGifB34Catalog],
  ['pixelGridB34', pixelGridB34Catalog],
  ['pngLosslessOptimizeB35', pngLosslessOptimizeB35Catalog],
  ['blurBackgroundB35', blurBackgroundB35Catalog],
  ['gaussianBlurB35', gaussianBlurB35Catalog],
  ['gifEditB36', gifEditB36Catalog],
  ['vectorTraceB36', vectorTraceB36Catalog],
  ['thumbhashB36', thumbhashB36Catalog],
  ['svgRasterizeB37', svgRasterizeB37Catalog],
  ['svgOptimizeB37', svgOptimizeB37Catalog],
  ['dateStampB37', dateStampB37Catalog],
  ['docs', DOCS_CATALOG],
]) for (const problem of validatePackedCatalog(catalog, SITE_LOCALES.length)) problems.push(`${label}: ${problem}`)
const lazyDocs = JSON.parse(readFileSync(new URL('../public/docs-i18n.json', import.meta.url), 'utf8'))
for (const problem of validatePackedCatalog(lazyDocs, SITE_LOCALES.length)) problems.push(`public/docs-i18n.json: ${problem}`)
if (lazyDocs.keys !== DOCS_CATALOG.keys || lazyDocs.values !== DOCS_CATALOG.values) {
  problems.push('public/docs-i18n.json is stale — run `node scripts/sync-docs-i18n.mjs`')
}

if (problems.length > 0) {
  console.error(`i18n check failed (${problems.length} problem${problems.length === 1 ? '' : 's'}):`)
  for (const problem of problems) console.error(`  - ${problem}`)
  process.exit(1)
}

console.log(
  `i18n check: OK — tools [${toolSummaries.join(', ')}]; site ${SITE_LOCALES.length} locales × ${siteKeys} keys`,
)
