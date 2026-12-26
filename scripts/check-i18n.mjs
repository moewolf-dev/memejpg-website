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

import { readdirSync, readFileSync } from 'node:fs'

import { COLLAGE_LOCALES, collageMessages } from '../sub/batch-image-collage/i18n/messages.ts'
import { IMAGE_FIT_LOCALES, imageFitMessages } from '../sub/image-fit-tools/i18n/messages.ts'
import { DOCUMENT_PHOTO_LOCALES, documentPhotoMessages } from '../sub/document-photo-resizer/i18n/messages.ts'
import { SOCIAL_AVATAR_LOCALES, socialAvatarMessages } from '../sub/social-avatar-maker/i18n/messages.ts'
import { IMAGE_TOOLKIT_LOCALES, imageToolkitMessages } from '../sub/image-toolkit/i18n/messages.ts'
import { DOCS_LOCALES, docsMessages } from '../src/docs/messages.ts'

const SITE_LOCALES_DIR = new URL('../src/locales/', import.meta.url)
const SITE_LOCALES = ['en', 'zh', 'ja', 'es', 'nl', 'ko', 'fr', 'de']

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
  ['docs', DOCS_LOCALES, docsMessages],
]

const toolSummaries = []
for (const [label, locales, trees] of toolDictionaries) {
  const reference = flatten(trees.en)
  if (reference.size === 0) problems.push(`${label}: en has no message keys`)
  checkDictionary(`tool/${label}`, locales, trees)
  toolSummaries.push(`${label} ${locales.length}×${reference.size}`)
}

// --- site dictionaries: one file per language, checked for the same things ---------
const siteFiles = readdirSync(SITE_LOCALES_DIR)
  .filter((name) => name.endsWith('.ts'))
  .map((name) => name.replace(/\.ts$/, ''))

const unexpectedFiles = siteFiles.filter((name) => !SITE_LOCALES.includes(name))
for (const name of unexpectedFiles) {
  problems.push(`site: src/locales/${name}.ts is not a supported locale`)
}

const siteTrees = {}
for (const locale of SITE_LOCALES) {
  if (!siteFiles.includes(locale)) {
    problems.push(`site: src/locales/${locale}.ts is missing`)
    continue
  }
  const source = readFileSync(new URL(`${locale}.ts`, SITE_LOCALES_DIR), 'utf8')
  // A locale file must be data only: no imports, no other locale's tree.
  if (/from\s+['"]/.test(source)) problems.push(`site/${locale}: locale files must not import (found an import)`)
  if (!/export default \{/.test(source)) problems.push(`site/${locale}: expected a single default-exported object`)
  siteTrees[locale] = (await import(new URL(`${locale}.ts`, SITE_LOCALES_DIR).href)).default
}

const siteKeys = checkDictionary('site', SITE_LOCALES, siteTrees)

if (problems.length > 0) {
  console.error(`i18n check failed (${problems.length} problem${problems.length === 1 ? '' : 's'}):`)
  for (const problem of problems) console.error(`  - ${problem}`)
  process.exit(1)
}

console.log(
  `i18n check: OK — tools [${toolSummaries.join(', ')}]; site ${SITE_LOCALES.length} files × ${siteKeys} keys`,
)
