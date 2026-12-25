import { describe, expect, it } from 'vitest'

import { containRect, coverCrop, drawGeometry, planDecode } from './geometry'

describe('coverCrop', () => {
  it('removes equal side bands from a wide image', () => {
    expect(coverCrop(1200, 800, 400, 400)).toEqual({ x: 200, y: 0, width: 800, height: 800 })
  })

  it('removes equal top and bottom bands from a tall image', () => {
    expect(coverCrop(800, 1200, 400, 400)).toEqual({ x: 0, y: 200, width: 800, height: 800 })
  })

  it('keeps a square source untouched', () => {
    expect(coverCrop(500, 500, 100, 100)).toEqual({ x: 0, y: 0, width: 500, height: 500 })
  })
})

describe('containRect', () => {
  it('letterboxes a wide image inside a square', () => {
    expect(containRect(1200, 600, 400, 400)).toEqual({ x: 0, y: 100, width: 400, height: 200 })
  })

  it('pillarboxes a tall image inside a square', () => {
    expect(containRect(300, 600, 400, 400)).toEqual({ x: 100, y: 0, width: 200, height: 400 })
  })
})

describe('drawGeometry', () => {
  it('fills the whole target in cover mode', () => {
    const geometry = drawGeometry(1200, 800, 400, 400, 'cover')
    expect(geometry).toEqual({
      sx: 200,
      sy: 0,
      sw: 800,
      sh: 800,
      dx: 0,
      dy: 0,
      dw: 400,
      dh: 400,
    })
  })

  it('centres the image and its padding in contain mode', () => {
    const geometry = drawGeometry(1200, 600, 400, 400, 'contain')
    expect(geometry).toEqual({
      sx: 0,
      sy: 0,
      sw: 1200,
      sh: 600,
      dx: 0,
      dy: 100,
      dw: 400,
      dh: 200,
    })
  })
})

describe('planDecode', () => {
  it('decodes a normal cover job at exactly the post-crop scale', () => {
    const plan = planDecode(4000, 3000, 400, 400, 'cover')
    expect(plan).toMatchObject({ mode: 'resize', resizeWidth: 534, resizeHeight: 400 })
  })

  it('never decodes more pixels than contain needs', () => {
    const plan = planDecode(4000, 3000, 400, 400, 'contain')
    expect(plan).toMatchObject({ mode: 'resize', resizeWidth: 400, resizeHeight: 300 })
  })

  it('crops an extreme panorama before resizing instead of decoding 100 MP', () => {
    const plan = planDecode(20000, 200, 256, 256, 'cover')
    expect(plan.mode).toBe('crop')
    expect(plan.crop).toEqual({ x: 9900, y: 0, width: 200, height: 200 })
    expect(plan).toMatchObject({ resizeWidth: 256, resizeHeight: 256 })
  })

  it('handles a tall phone screenshot in cover mode', () => {
    const plan = planDecode(1170, 2532, 320, 320, 'cover')
    expect(plan.mode).toBe('resize')
    expect(plan.resizeWidth).toBeGreaterThanOrEqual(320)
  })
})
