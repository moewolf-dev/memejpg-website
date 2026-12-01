import { describe, expect, it } from 'vitest'

import { MAX_FILES, MAX_INPUT_BYTES } from './limits'
import { fitWithin, isNoiseFileName, planInputs, type InputCandidate, type SlotTarget } from './input-plan'

function candidate(overrides: Partial<InputCandidate> & { id: string }): InputCandidate {
  return {
    name: `${overrides.id}.png`,
    size: 1024,
    format: 'png',
    level: 'L0',
    width: 2000,
    height: 1500,
    ...overrides,
  }
}

const slot = (width: number, height: number): SlotTarget => ({ width, height })

describe('isNoiseFileName', () => {
  it('skips system and hidden files', () => {
    for (const name of ['.DS_Store', 'Thumbs.db', 'desktop.ini', 'photos/.DS_Store', 'a/.git/config', 'x/node_modules/y.png']) {
      expect(isNoiseFileName(name), name).toBe(true)
    }
  })

  it('keeps ordinary image names, including dots elsewhere in the path', () => {
    for (const name of ['photo.png', 'trip/night.1.jpg', 'my.folder/image.webp']) {
      expect(isNoiseFileName(name), name).toBe(false)
    }
  })
})

describe('fitWithin', () => {
  it('covers the slot without upscaling the source', () => {
    // 2000x1500 into 1000x1000 (cover): scale 0.667 -> 1333x1000 (covers both axes)
    expect(fitWithin({ width: 2000, height: 1500 }, slot(1000, 1000), 'cover')).toEqual({
      width: 1333,
      height: 1000,
    })
  })

  it('contains the slot without cropping', () => {
    expect(fitWithin({ width: 2000, height: 1500 }, slot(1000, 1000), 'contain')).toEqual({
      width: 1000,
      height: 750,
    })
  })

  it('never decodes larger than the source', () => {
    expect(fitWithin({ width: 200, height: 100 }, slot(4096, 4096), 'cover')).toEqual({
      width: 200,
      height: 100,
    })
    expect(fitWithin({ width: 200, height: 100 }, slot(4096, 4096), 'contain')).toEqual({
      width: 200,
      height: 100,
    })
  })

  it('guards against degenerate sizes', () => {
    expect(fitWithin({ width: 0, height: 0 }, slot(10, 10))).toEqual({ width: 1, height: 1 })
  })
})

describe('planInputs', () => {
  it('assigns one image per slot', () => {
    const result = planInputs(
      [candidate({ id: 'a' }), candidate({ id: 'b' }), candidate({ id: 'c' })],
      [slot(300, 300), slot(300, 300), slot(300, 300)],
      { allowDuplicate: false, residentPixelBudget: 20_000_000 },
    )
    expect(result.status).toBe('ok')
    expect(result.entries).toHaveLength(3)
    expect(result.entries.map((entry) => entry.candidateId)).toEqual(['a', 'b', 'c'])
  })

  it('reports insufficient assets instead of silently repeating images', () => {
    const result = planInputs([candidate({ id: 'only' })], [slot(300, 300), slot(300, 300)], {
      allowDuplicate: false,
    })
    expect(result.status).toBe('insufficient')
    expect(result.entries).toEqual([])
    expect(result.warnings.some((warning) => warning.code === 'insufficient-assets')).toBe(true)
  })

  it('allows reuse when duplicates are permitted', () => {
    const result = planInputs([candidate({ id: 'only' })], [slot(300, 300), slot(300, 300)], {
      allowDuplicate: true,
    })
    expect(result.status).toBe('ok')
    expect(result.entries.map((entry) => entry.candidateId)).toEqual(['only', 'only'])
  })

  it('drops noise, unsupported formats and duplicates with distinct reasons', () => {
    const result = planInputs(
      [
        candidate({ id: 'ok1' }),
        candidate({ id: 'noise', name: '.DS_Store' }),
        candidate({ id: 'heic', format: 'heic', level: 'L2' }),
        candidate({ id: 'ok2', hash: 'same' }),
        candidate({ id: 'ok3', hash: 'same' }),
      ],
      [slot(300, 300)],
      { allowDuplicate: false },
    )
    const reasons = Object.fromEntries(result.skipped.map((item) => [item.id, item.reason]))
    expect(reasons.noise).toBe('noise')
    expect(reasons.heic).toBe('unsupported-format')
    expect(reasons.ok3).toBe('duplicate')
    expect(result.entries[0].candidateId).toBe('ok1')
    expect(result.warnings.some((warning) => warning.code === 'duplicates-merged')).toBe(true)
  })

  it('merges identical content even when it has different names', () => {
    const result = planInputs(
      [
        candidate({ id: 'a', name: 'one.png', hash: 'h1' }),
        candidate({ id: 'b', name: 'two.png', hash: 'h1' }),
      ],
      [slot(300, 300)],
      { allowDuplicate: false },
    )
    expect(result.entries).toHaveLength(1)
    expect(result.skipped.some((item) => item.reason === 'duplicate')).toBe(true)
  })

  it('enforces the file and byte caps', () => {
    const many = Array.from({ length: MAX_FILES + 2 }, (_, index) => candidate({ id: `f${index}` }))
    const byFiles = planInputs(many, [slot(100, 100)], { allowDuplicate: true })
    expect(byFiles.skipped.filter((item) => item.reason === 'over-file-limit')).toHaveLength(2)
    expect(byFiles.warnings.some((warning) => warning.code === 'files-limit')).toBe(true)

    const big = planInputs(
      [candidate({ id: 'big', size: MAX_INPUT_BYTES + 1 })],
      [slot(100, 100)],
      { allowDuplicate: true },
    )
    expect(big.skipped[0].reason).toBe('over-byte-limit')
    expect(big.warnings.some((warning) => warning.code === 'bytes-limit')).toBe(true)
  })

  it('keeps the decode plan inside the resident budget by scaling down', () => {
    const files = Array.from({ length: 6 }, (_, index) => candidate({ id: `f${index}` }))
    const slots = Array.from({ length: 6 }, () => slot(1000, 1000))
    const result = planInputs(files, slots, {
      allowDuplicate: false,
      residentPixelBudget: 2_000_000,
    })
    expect(result.totalTargetPixels).toBeLessThanOrEqual(2_000_000)
    expect(result.entries.every((entry) => entry.downgraded)).toBe(true)
    expect(result.warnings.some((warning) => warning.code === 'downgraded-for-budget')).toBe(true)
  })

  it('does not downgrade when the plan already fits', () => {
    const result = planInputs([candidate({ id: 'a', width: 800, height: 800 })], [slot(300, 300)], {
      residentPixelBudget: 5_000_000,
      allowDuplicate: false,
      fit: 'contain',
    })
    expect(result.entries[0].downgraded).toBe(false)
    expect(result.entries[0]).toMatchObject({ targetWidth: 300, targetHeight: 300 })
  })

  it('falls back to the slot size when the source dimensions are unknown', () => {
    const result = planInputs([candidate({ id: 'a', width: undefined, height: undefined })], [slot(640, 480)], {
      allowDuplicate: false,
      residentPixelBudget: 5_000_000,
    })
    expect(result.entries[0]).toMatchObject({ targetWidth: 640, targetHeight: 480 })
  })

  it('returns an empty plan when there are no slots', () => {
    const result = planInputs([candidate({ id: 'a' })], [], { allowDuplicate: false })
    expect(result.entries).toEqual([])
    expect(result.status).toBe('ok')
  })

  it('never exceeds the product pixel ceiling even with a huge budget', () => {
    const result = planInputs(
      [candidate({ id: 'a', width: 4000, height: 4000 })],
      [slot(4096, 4096)],
      { allowDuplicate: false, residentPixelBudget: Number.MAX_SAFE_INTEGER },
    )
    expect(result.totalTargetPixels).toBeLessThanOrEqual(16_777_216)
  })
})
