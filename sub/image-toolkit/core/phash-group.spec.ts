import { describe, expect, it } from 'vitest'

import {
  blockMeanHash,
  buildPhashGroupReport,
  hammingDistanceHex,
  PHASH_NOTICE,
  PHASH_SEMANTICS,
  phashGroupJson,
  type PhashFileInput,
} from './phash-group'

function solid(width: number, height: number, rgba: number[]): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i += 1) out.set(rgba, i * 4)
  return out
}

function input(index: number, hash: string, name = `f${index}.png`): PhashFileInput {
  return { id: `f-${index}`, index, name, bytes: 100 + index, width: 16, height: 16, hash }
}

describe('phash-group core', () => {
  it('computes deterministic block-mean hashes with block >= median bits and lowercase hex', async () => {
    const width = 4
    const height = 4
    const pixels = new Uint8ClampedArray(width * height * 4)
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const value = x < 2 ? 0 : 255
        const at = (y * width + x) * 4
        pixels[at] = value
        pixels[at + 1] = value
        pixels[at + 2] = value
        pixels[at + 3] = 255
      }
    }
    const hash = await blockMeanHash(pixels, width, height, 4, { yieldEvery: async () => {} })
    expect(hash.hash).toBe('3333')
    expect(hash.bits).toBe(4)
    const uniform = await blockMeanHash(solid(5, 7, [10, 20, 30, 255]), 5, 7, 4, { yieldEvery: async () => {} })
    expect(uniform.hash).toBe('ffff')
    for (const bits of [4, 8, 12, 16] as const) {
      const result = await blockMeanHash(solid(9, 9, [1, 2, 3, 255]), 9, 9, bits, { yieldEvery: async () => {} })
      expect(result.hash).toHaveLength((bits * bits) / 4)
    }
  })

  it('flattens alpha over white and never reads hidden RGB at alpha=0', async () => {
    const width = 4
    const height = 4
    const pixels = new Uint8ClampedArray(width * height * 4)
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const at = (y * width + x) * 4
        if (y < 2) {
          // Hidden bright RGB with alpha 0 must flatten to white, not black.
          pixels[at] = 255
          pixels[at + 1] = 0
          pixels[at + 2] = 255
          pixels[at + 3] = 0
        } else {
          pixels[at] = 255
          pixels[at + 1] = 255
          pixels[at + 2] = 255
          pixels[at + 3] = 255
        }
      }
    }
    const hidden = await blockMeanHash(pixels, width, height, 4, { yieldEvery: async () => {} })
    expect(hidden.hash).toBe('ffff')
    // Opaque top black, bottom white: median 127.5 -> top nibble 0, bottom nibble f.
    const opaque = new Uint8ClampedArray(width * height * 4)
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const at = (y * width + x) * 4
        const value = y < 2 ? 0 : 255
        opaque[at] = value
        opaque[at + 1] = value
        opaque[at + 2] = value
        opaque[at + 3] = 255
      }
    }
    const result = await blockMeanHash(opaque, width, height, 4, { yieldEvery: async () => {} })
    expect(result.hash).toBe('00ff')
  })

  it('calculates Hamming distances and validates hex hashes', () => {
    expect(hammingDistanceHex('00', 'ff')).toBe(8)
    expect(hammingDistanceHex('f0', '0f')).toBe(8)
    expect(hammingDistanceHex('0f', '0f')).toBe(0)
    expect(hammingDistanceHex('0000', '0001')).toBe(1)
    expect(() => hammingDistanceHex('zz', '00')).toThrowError(expect.objectContaining({ code: 'PHASH-1001' }))
    expect(() => hammingDistanceHex('0', '00')).toThrowError(expect.objectContaining({ code: 'PHASH-1001' }))
  })

  it('groups by single-linkage Hamming threshold and reports chains, pairs, diameter and non-destructive notice', () => {
    const report = buildPhashGroupReport(
      [input(1, '0000'), input(2, '0001'), input(3, '0011'), input(4, 'ff00')],
      { bits: 4, threshold: 1 },
    )
    expect(report.algorithm).toBe('block-mean-hash')
    expect(report.distance).toBe('hamming')
    expect(report.notice).toBe(PHASH_NOTICE)
    expect(report.semantics).toBe(PHASH_SEMANTICS)
    expect(report.summary).toMatchObject({ totalFiles: 4, groups: 1, groupedFiles: 3, uniqueFiles: 1, threshold: 1 })
    expect(report.groups).toHaveLength(1)
    const group = report.groups[0]
    expect(group.groupId).toBe('g1')
    expect(group.members.map((member) => member.index)).toEqual([1, 2, 3])
    expect(group.size).toBe(3)
    expect(group.diameter).toBe(2)
    expect(group.isChain).toBe(true)
    expect(group.chainExample).toEqual({ path: [1, 2, 3], edgeDistances: [1, 1], endpointDistance: 2 })
    expect(group.edges).toEqual([{ a: 1, b: 2, distance: 1 }, { a: 2, b: 3, distance: 1 }])
    const pair13 = report.pairs.find((pair) => pair.a === 1 && pair.b === 3)
    expect(pair13).toEqual({ a: 1, b: 3, distance: 2, withinThreshold: false })
    expect(report.files.map((file) => file.role)).toEqual(['member', 'member', 'member', 'unique'])
    expect(report.files[3]).toMatchObject({ groupId: null, nearestDistance: 8 })
    expect(report.files[0]).toMatchObject({ groupId: 'g1', nearestIndex: 2, nearestDistance: 1 })
    expect(PHASH_NOTICE).toContain('not byte equality')
    expect(PHASH_NOTICE).toContain('false positives')
    expect(PHASH_NOTICE).toContain('never modified or deleted')
    const parsed = JSON.parse(phashGroupJson(report))
    expect(parsed.groups[0].chainExample.path).toEqual([1, 2, 3])
    expect(parsed.files[0].name).toBe('f1.png')
  })

  it('does not mark a group as chained when every member pair is within threshold', () => {
    const report = buildPhashGroupReport(
      [input(1, '0000'), input(2, '0001'), input(3, '0011')],
      { bits: 4, threshold: 2 },
    )
    expect(report.groups[0].diameter).toBe(2)
    expect(report.groups[0].isChain).toBe(false)
    expect(report.groups[0].chainExample).toBeNull()
    expect(report.pairs.every((pair) => pair.withinThreshold)).toBe(true)
  })

  it('normalizes/validates config, hash lengths, limits and cancellation', async () => {
    expect(() => buildPhashGroupReport([input(1, '0000')], { bits: 8, threshold: 4 })).toThrowError(expect.objectContaining({ code: 'PHASH-1001' }))
    expect(() => buildPhashGroupReport([input(1, '0000')], { bits: 4, threshold: 17 })).toThrowError(expect.objectContaining({ code: 'PHASH-1001' }))
    expect(() => buildPhashGroupReport([], { bits: 4, threshold: 1 })).toThrowError(expect.objectContaining({ code: 'PHASH-1006' }))
    const many = Array.from({ length: 21 }, (_, i) => input(i + 1, '0000'))
    expect(() => buildPhashGroupReport(many, { bits: 4, threshold: 1 })).toThrowError(expect.objectContaining({ code: 'PHASH-1004' }))
    await expect(blockMeanHash(solid(2, 2, [0, 0, 0, 255]), 2, 2, 5 as never)).rejects.toMatchObject({ code: 'PHASH-1001' })
    await expect(blockMeanHash(solid(2, 2, [0, 0, 0, 255]), 2, 2, 4, { shouldCancel: () => true, yieldEvery: async () => {} })).rejects.toMatchObject({ code: 'PHASH-9001' })
  })
})
