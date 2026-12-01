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

import { COLLAGE_LOCALES, collageMessages } from '../sub/batch-image-collage/i18n/messages.ts'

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
const reference = flatten(collageMessages.en)

if (reference.size === 0) problems.push('en has no message keys')

for (const locale of COLLAGE_LOCALES) {
  if (!collageMessages[locale]) {
    problems.push(`missing locale: ${locale}`)
    continue
  }
  const flat = flatten(collageMessages[locale])

  for (const key of reference.keys()) {
    if (!flat.has(key)) problems.push(`${locale}: missing key "${key}"`)
  }
  for (const key of flat.keys()) {
    if (!reference.has(key)) problems.push(`${locale}: extra key "${key}"`)
  }

  for (const [key, text] of flat) {
    if (text.trim() === '') {
      problems.push(`${locale}: empty value for "${key}"`)
      continue
    }
    const expected = placeholders(reference.get(key) ?? '')
    const actual = placeholders(text)
    if (expected.size !== actual.size || [...expected].some((name) => !actual.has(name))) {
      problems.push(
        `${locale}: placeholder mismatch for "${key}" (expected ${[...expected].join(', ') || 'none'}, got ${[...actual].join(', ') || 'none'})`,
      )
    }
    const cognate = COGNATE_ALLOWLIST.has(`${locale}:${key}`)
    if (locale !== 'en' && !cognate && LEFT_OVER_ALLOWLIST.has(text.trim()) === false) {
      const english = reference.get(key)
      // Only flag exact copies of the English string; partial matches are fine
      // (many short labels are legitimately identical across languages).
      if (english !== undefined && text === english && /[A-Za-z]/.test(text) && text.length > 3) {
        problems.push(`${locale}: "${key}" is still the English text`)
      }
    }
  }
}

if (problems.length > 0) {
  console.error(`i18n check failed (${problems.length} problem${problems.length === 1 ? '' : 's'}):`)
  for (const problem of problems) console.error(`  - ${problem}`)
  process.exit(1)
}

console.log(
  `i18n check: OK — ${COLLAGE_LOCALES.length} locales × ${reference.size} keys, placeholders consistent`,
)
