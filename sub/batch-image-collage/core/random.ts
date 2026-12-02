/**
 * Deterministic pseudo-random source (D-15 / L-17).
 *
 * Constraints that make the "same seed => same result" promise testable:
 * - never call Math.random() for anything that affects output;
 * - one shared implementation for selection, layout jitter and shuffling;
 * - seeds are uint32 and survive a text round-trip (8 hex digits).
 *
 * Promise levels (see the plan's D-15):
 * - L1 semantic: selection order + slot coordinates must match across browsers
 *   and devices. This is what golden vectors below protect.
 * - L2 pixel: identical bytes within the same browser build.
 * - L3 visual: cross-browser differences are allowed.
 */

export type Seed = number

const UINT32_MAX = 0xffffffff

/** Coerces arbitrary input into a uint32 seed without losing entropy. */
export function normalizeSeed(input: number | string): Seed {
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return 0
    return Math.trunc(input) >>> 0
  }

  const text = input.trim()
  if (text === '') return 0

  const literal = parseSeedLiteral(text)
  if (literal !== null) return literal

  // Fallback: FNV-1a over UTF-16 code units, so arbitrary strings still map to a
  // stable seed instead of silently collapsing to 0.
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash >>> 0
}

/**
 * Parses a literal seed written by a human: decimal (`42`), 0x-prefixed hex
 * (`0x2a`) or a bare 8-digit hex produced by `formatSeed` (`a3f9c21b`).
 * Bare hex is limited to 8 digits so ordinary words like "add" stay ambiguous
 * only for genuinely hexadecimal-looking input.
 */
function parseSeedLiteral(text: string): Seed | null {
  if (/^\d+$/.test(text)) {
    // Decimal: keep low 32 bits. Avoids precision loss for huge user input.
    return Number(BigInt(text) & BigInt(UINT32_MAX))
  }
  if (/^0x[0-9a-f]+$/i.test(text)) {
    return Number(BigInt(text) & BigInt(UINT32_MAX))
  }
  if (/^[0-9a-f]{1,8}$/i.test(text)) {
    return Number.parseInt(text, 16) >>> 0
  }
  return null
}

/** 8 lowercase hex digits, e.g. "a3f9c21b". Used in share links and file names. */
export function formatSeed(seed: Seed): string {
  return (seed >>> 0).toString(16).padStart(8, '0')
}

/** Parses a user-supplied seed string. Returns null when it cannot be parsed. */
export function parseSeed(text: string): Seed | null {
  const value = text.trim()
  if (value === '') return null
  return parseSeedLiteral(value)
}

/** mulberry32: 32-bit state, fast, good enough for layout jitter. */
export function mulberry32(seed: Seed): () => number {
  let state = seed >>> 0
  return function next(): number {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Small convenience wrapper used by layouts and by asset selection. */
export class RandomSource {
  private readonly nextFloat: () => number

  constructor(seed: Seed) {
    this.nextFloat = mulberry32(normalizeSeed(seed))
  }

  /** Float in [0, 1). */
  next(): number {
    return this.nextFloat()
  }

  /** Float in [min, max). */
  range(min: number, max: number): number {
    return min + (max - min) * this.nextFloat()
  }

  /** Integer in [0, maxExclusive). */
  nextInt(maxExclusive: number): number {
    if (!Number.isFinite(maxExclusive) || maxExclusive <= 0) return 0
    return Math.floor(this.nextFloat() * maxExclusive)
  }

  /** Uniform pick; returns undefined only for an empty list. */
  pick<T>(items: readonly T[]): T | undefined {
    if (items.length === 0) return undefined
    return items[this.nextInt(items.length)]
  }

  /** Fisher-Yates on a copy: input order is never mutated. */
  shuffle<T>(items: readonly T[]): T[] {
    const output = items.slice()
    for (let i = output.length - 1; i > 0; i -= 1) {
      const j = this.nextInt(i + 1)
      const tmp = output[i]
      output[i] = output[j]
      output[j] = tmp
    }
    return output
  }

  /**
   * Picks `count` distinct items without replacement.
   * Returns as many items as possible when `count` exceeds the pool size, so the
   * caller (not this function) decides whether that is an error.
   */
  sampleWithoutReplacement<T>(items: readonly T[], count: number): T[] {
    if (count <= 0 || items.length === 0) return []
    return this.shuffle(items).slice(0, Math.min(count, items.length))
  }
}

/**
 * Derives the next seed for "shuffle" (I-04).
 *
 * `entropy` is injected so the behaviour is testable: the result must always differ
 * from the current seed (a shuffle that sometimes does nothing feels broken), and it
 * must stay a uint32 because the share link and the PRNG both assume that range.
 */
export function nextSeed(current: Seed, entropy: number): Seed {
  const mixed = (Math.floor(Math.abs(entropy)) ^ (current + 0x9e3779b1)) >>> 0
  // `mixed` can collide with `current` for adversarial inputs; step away instead of
  // returning an identical seed.
  return mixed === current ? (current + 1) >>> 0 : mixed
}
