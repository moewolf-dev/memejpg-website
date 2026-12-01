import { describe, expect, it } from 'vitest'

import {
  JPEG_FLATTEN_COLOR,
  flattenColor,
  isOpaqueOnly,
  needsFlatten,
} from './encode-plan'

const transparent = { kind: 'transparent' as const }
const solid = { kind: 'solid' as const, color: '#112233' }
const gradient = { kind: 'linear-gradient' as const, from: '#000000', to: '#ffffff', angle: 0 }
const blur = { kind: 'blur-sample' as const, amount: 20 }

describe('isOpaqueOnly', () => {
  it('recognises JPEG in any casing', () => {
    expect(isOpaqueOnly('image/jpeg')).toBe(true)
    expect(isOpaqueOnly('IMAGE/JPEG')).toBe(true)
    expect(isOpaqueOnly('image/jpg')).toBe(true)
  })

  it('treats PNG and WebP as alpha-capable', () => {
    expect(isOpaqueOnly('image/png')).toBe(false)
    expect(isOpaqueOnly('image/webp')).toBe(false)
  })
})

describe('needsFlatten', () => {
  it('flattens a transparent collage exported as JPEG', () => {
    expect(needsFlatten('image/jpeg', transparent)).toBe(true)
  })

  it('does not flatten a transparent PNG or WebP', () => {
    expect(needsFlatten('image/png', transparent)).toBe(false)
    expect(needsFlatten('image/webp', transparent)).toBe(false)
  })

  it('does not flatten a collage with its own background', () => {
    for (const background of [solid, gradient, blur]) {
      expect(needsFlatten('image/jpeg', background), background.kind).toBe(false)
    }
  })

  it('handles a missing background', () => {
    expect(needsFlatten('image/jpeg', undefined)).toBe(false)
  })
})

describe('flattenColor', () => {
  it('keeps a solid background colour', () => {
    expect(flattenColor(solid)).toBe('#112233')
  })

  it('falls back to white for gradients, blur and transparency', () => {
    expect(flattenColor(transparent)).toBe(JPEG_FLATTEN_COLOR)
    expect(flattenColor(gradient)).toBe(JPEG_FLATTEN_COLOR)
    expect(flattenColor(blur)).toBe(JPEG_FLATTEN_COLOR)
    expect(flattenColor(undefined)).toBe(JPEG_FLATTEN_COLOR)
  })
})
