import { describe, expect, it } from 'vitest'

import {
  RandomSource,
  formatSeed,
  mulberry32,
  normalizeSeed,
  parseSeed,
  nextSeed,
} from './random'

describe('seed round-trip', () => {
  it('formats as 8 hex digits', () => {
    expect(formatSeed(0)).toBe('00000000')
    expect(formatSeed(0xa3f9c21b)).toBe('a3f9c21b')
    expect(formatSeed(255)).toBe('000000ff')
  })

  it('parses decimal, hex and round-trips formatted seeds', () => {
    expect(parseSeed('42')).toBe(42)
    expect(parseSeed('0x2a')).toBe(42)
    expect(parseSeed('a3f9c21b')).toBe(0xa3f9c21b)
    const seed = normalizeSeed('instagram-story-01')
    expect(parseSeed(formatSeed(seed))).toBe(seed)
    // A seed pasted from the UI must survive the hex round-trip.
    for (const sample of [0, 1, 42, 0xdeadbeef, 0xffffffff]) {
      expect(parseSeed(formatSeed(sample))).toBe(sample)
    }
  })

  it('rejects empty and non-numeric input', () => {
    expect(parseSeed('')).toBeNull()
    expect(parseSeed('not-a-seed')).toBeNull()
  })

  it('maps arbitrary strings to a stable uint32', () => {
    const a = normalizeSeed('羊角曲线')
    const b = normalizeSeed('羊角曲线')
    expect(a).toBe(b)
    expect(a).toBeGreaterThanOrEqual(0)
    expect(a).toBeLessThanOrEqual(0xffffffff)
    expect(normalizeSeed('羊角曲线')).not.toBe(normalizeSeed('螺旋'))
  })

  it('coerces out-of-range and invalid numbers safely', () => {
    expect(normalizeSeed(-1)).toBe(4294967295)
    expect(normalizeSeed(Number.NaN)).toBe(0)
    expect(normalizeSeed(Number.POSITIVE_INFINITY)).toBe(0)
    expect(normalizeSeed(2 ** 40)).toBe(0) // 2^40 & 0xffffffff === 0
  })
})

describe('mulberry32 golden vectors', () => {
  // These values pin the algorithm. If a refactor changes them, every stored
  // seed in share links and file names becomes non-reproducible — treat a diff
  // here as a breaking change, not a test fix.
  const cases: Array<[number, number[]]> = [
    [0, [0.2664292087, 0.0003297457, 0.2232720274, 0.1462021479, 0.4673278229]],
    [1, [0.6270739406, 0.0027357212, 0.52744704, 0.9810509675, 0.9683778982]],
    [42, [0.6011037519, 0.448290559, 0.8524657935, 0.6697340414, 0.1748138987]],
  ]

  it.each(cases)('seed %i produces the documented sequence', (seed, expected) => {
    const next = mulberry32(seed)
    const actual = expected.map(() => next())
    actual.forEach((value, index) => {
      expect(value).toBeCloseTo(expected[index], 10)
    })
  })

  it('stays inside [0, 1)', () => {
    const next = mulberry32(123456)
    for (let i = 0; i < 1000; i += 1) {
      const value = next()
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })
})

describe('RandomSource', () => {
  it('is reproducible for the same seed', () => {
    const a = new RandomSource(42)
    const b = new RandomSource(42)
    const seqA = Array.from({ length: 20 }, () => a.next())
    const seqB = Array.from({ length: 20 }, () => b.next())
    expect(seqA).toEqual(seqB)
  })

  it('shuffles deterministically without mutating the input', () => {
    const input = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
    const shuffled = new RandomSource(42).shuffle(input)
    expect(shuffled).toEqual([0, 7, 3, 5, 2, 1, 8, 9, 4, 6])
    expect(input).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
  })

  it('produces a permutation, never duplicates', () => {
    const input = Array.from({ length: 50 }, (_, i) => i)
    const shuffled = new RandomSource(7).shuffle(input)
    expect(new Set(shuffled).size).toBe(50)
  })

  it('samples without replacement and caps at pool size', () => {
    const pool = ['a', 'b', 'c', 'd', 'e']
    const source = new RandomSource(99)
    const picked = source.sampleWithoutReplacement(pool, 3)
    expect(picked).toHaveLength(3)
    expect(new Set(picked).size).toBe(3)

    expect(source.sampleWithoutReplacement(pool, 99)).toHaveLength(5)
    expect(source.sampleWithoutReplacement(pool, 0)).toEqual([])
    expect(source.sampleWithoutReplacement([], 3)).toEqual([])
  })

  it('picks undefined only from an empty list', () => {
    expect(new RandomSource(1).pick([])).toBeUndefined()
    expect(new RandomSource(1).pick(['only'])).toBe('only')
  })

  it('keeps integers inside the requested bound', () => {
    const source = new RandomSource(2024)
    for (let i = 0; i < 500; i += 1) {
      const value = source.nextInt(10)
      expect(Number.isInteger(value)).toBe(true)
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(10)
    }
    expect(source.nextInt(0)).toBe(0)
    expect(source.nextInt(-5)).toBe(0)
  })

  it('keeps floats inside the requested range', () => {
    const source = new RandomSource(11)
    for (let i = 0; i < 500; i += 1) {
      const value = source.range(-2, 3)
      expect(value).toBeGreaterThanOrEqual(-2)
      expect(value).toBeLessThan(3)
    }
  })
})

describe('nextSeed (I-04)', () => {
  it('never returns the current seed', () => {
    const seeds = [0, 1, 42, 0xffffffff, 0x9e3779b1]
    for (const seed of seeds) {
      for (const entropy of [0, 1, Date.now(), 0xffffffff]) {
        expect(nextSeed(seed, entropy), `${seed} / ${entropy}`).not.toBe(seed)
      }
    }
  })

  it('stays a uint32', () => {
    for (const entropy of [1, 2 ** 40, -5, 0.5]) {
      const value = nextSeed(12345, entropy)
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThanOrEqual(0xffffffff)
      expect(Number.isInteger(value)).toBe(true)
    }
  })

  it('is deterministic for the same inputs', () => {
    expect(nextSeed(7, 1000)).toBe(nextSeed(7, 1000))
  })
})
