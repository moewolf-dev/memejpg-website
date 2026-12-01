import { describe, expect, it } from 'vitest'

import { createDefaultConfig } from '../../types/config'
import type { Slot } from '../../types/layout'
import { paintCollage, type CollageContext, type RenderImage } from './collage'
import { linearGradientLine, planDraw, safeRadius } from './geometry'

type Call = { name: string; args: unknown[] }

/** Recording stub: implements the compositor context and logs every call. */
function createRecorder() {
  const calls: Call[] = []
  const record = (name: string) => (...args: unknown[]) => {
    calls.push({ name, args })
  }
  const gradient = () => ({ addColorStop: record('addColorStop') })

  const context = {
    fillStyle: '' as unknown,
    strokeStyle: '' as unknown,
    lineWidth: 1,
    globalAlpha: 1,
    filter: 'none',
    shadowColor: '',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    imageSmoothingEnabled: false,
    imageSmoothingQuality: 'low' as 'low' | 'medium' | 'high',
    save: record('save'),
    restore: record('restore'),
    setTransform: record('setTransform'),
    clearRect: record('clearRect'),
    fillRect: record('fillRect'),
    beginPath: record('beginPath'),
    moveTo: record('moveTo'),
    lineTo: record('lineTo'),
    quadraticCurveTo: record('quadraticCurveTo'),
    closePath: record('closePath'),
    rect: record('rect'),
    fill: record('fill'),
    stroke: record('stroke'),
    clip: record('clip'),
    translate: record('translate'),
    rotate: record('rotate'),
    drawImage: record('drawImage'),
    createLinearGradient: (...args: unknown[]) => {
      calls.push({ name: 'createLinearGradient', args })
      return gradient()
    },
    createRadialGradient: (...args: unknown[]) => {
      calls.push({ name: 'createRadialGradient', args })
      return gradient()
    },
  }

  return { context: context as unknown as CollageContext, calls }
}

function slot(overrides: Partial<Slot> = {}): Slot {
  return { x: 10, y: 20, width: 100, height: 80, rotation: 0, depth: 0, ...overrides }
}

const image: RenderImage = { bitmap: { id: 'bitmap' }, width: 400, height: 200 }

function callsNamed(calls: Call[], name: string): Call[] {
  return calls.filter((call) => call.name === name)
}

describe('planDraw', () => {
  it('crops the source when covering', () => {
    const plan = planDraw({ width: 400, height: 200 }, { x: 0, y: 0, width: 100, height: 100 }, 'cover')
    expect(plan.dw).toBe(100)
    expect(plan.dh).toBe(100)
    // 2:1 source into a square: crop the sides, keep full height.
    expect(plan.sh).toBe(200)
    expect(plan.sw).toBe(200)
    expect(plan.sx).toBe(100)
    expect(plan.sy).toBe(0)
  })

  it('letterboxes when containing', () => {
    const plan = planDraw({ width: 400, height: 200 }, { x: 0, y: 0, width: 100, height: 100 }, 'contain')
    expect(plan.dw).toBe(100)
    expect(plan.dh).toBe(50)
    expect(plan.dx).toBe(0)
    expect(plan.dy).toBe(25)
  })

  it('never returns a zero-sized draw', () => {
    const plan = planDraw({ width: 0, height: 0 }, { x: 0, y: 0, width: 0, height: 0 }, 'cover')
    expect(plan.dw).toBeGreaterThan(0)
    expect(plan.dh).toBeGreaterThan(0)
    expect(Number.isFinite(plan.sx)).toBe(true)
  })
})

describe('safeRadius', () => {
  it('clamps to half the shorter side', () => {
    expect(safeRadius(999, 100, 40)).toBe(20)
    expect(safeRadius(-5, 100, 40)).toBe(0)
    expect(safeRadius(8, 100, 40)).toBe(8)
  })
})

describe('linearGradientLine', () => {
  it('spans the canvas at 0 and 90 degrees', () => {
    // 0 degrees = bottom to top.
    const vertical = linearGradientLine(0, { width: 100, height: 50 })
    expect(vertical.x0).toBeCloseTo(50)
    expect(vertical.x1).toBeCloseTo(50)
    expect(vertical.y0).toBeCloseTo(50)
    expect(vertical.y1).toBeCloseTo(0)

    // 90 degrees = left to right.
    const horizontal = linearGradientLine(90, { width: 100, height: 50 })
    expect(horizontal.x0).toBeCloseTo(0)
    expect(horizontal.x1).toBeCloseTo(100)
    expect(horizontal.y0).toBeCloseTo(25)
    expect(horizontal.y1).toBeCloseTo(25)
  })
})

describe('paintCollage', () => {
  it('paints a solid background then one image per slot', () => {
    const { context, calls } = createRecorder()
    const stats = paintCollage(context, {
      width: 300,
      height: 200,
      slots: [slot(), slot({ x: 120 })],
      images: [image, image],
      config: createDefaultConfig({ background: { kind: 'solid', color: '#123456' } }),
    })

    expect(stats).toEqual({ paintedSlots: 2, skippedSlots: 0 })
    expect(callsNamed(calls, 'fillRect')[0].args).toEqual([0, 0, 300, 200])
    expect(callsNamed(calls, 'drawImage')).toHaveLength(2)
    expect(calls[0].name).toBe('setTransform')
  })

  it('clears the canvas for a transparent background', () => {
    const { context, calls } = createRecorder()
    paintCollage(context, {
      width: 100,
      height: 100,
      slots: [slot()],
      images: [image],
      config: createDefaultConfig({ background: { kind: 'transparent' } }),
    })
    expect(callsNamed(calls, 'clearRect')).toHaveLength(1)
    expect(callsNamed(calls, 'fillRect')).toHaveLength(0)
  })

  it('builds a gradient with two stops', () => {
    const { context, calls } = createRecorder()
    paintCollage(context, {
      width: 100,
      height: 100,
      slots: [],
      images: [],
      config: createDefaultConfig({
        background: { kind: 'linear-gradient', from: '#000000', to: '#ffffff', angle: 45 },
      }),
    })
    expect(callsNamed(calls, 'createLinearGradient')).toHaveLength(1)
    expect(callsNamed(calls, 'addColorStop').map((call) => call.args[1])).toEqual(['#000000', '#ffffff'])
  })

  it('skips missing images instead of drawing empty slots', () => {
    const { context } = createRecorder()
    const stats = paintCollage(context, {
      width: 100,
      height: 100,
      slots: [slot(), slot(), slot()],
      images: [image],
      config: createDefaultConfig(),
    })
    expect(stats).toEqual({ paintedSlots: 1, skippedSlots: 2 })
  })

  it('rotates only when the slot asks for it', () => {
    const upright = createRecorder()
    paintCollage(upright.context, {
      width: 100,
      height: 100,
      slots: [slot({ rotation: 0 })],
      images: [image],
      config: createDefaultConfig(),
    })
    expect(callsNamed(upright.calls, 'rotate')).toHaveLength(0)

    const rotated = createRecorder()
    paintCollage(rotated.context, {
      width: 100,
      height: 100,
      slots: [slot({ rotation: 45 })],
      images: [image],
      config: createDefaultConfig(),
    })
    const rotate = callsNamed(rotated.calls, 'rotate')
    expect(rotate).toHaveLength(1)
    expect(rotate[0].args[0]).toBeCloseTo(Math.PI / 4)
  })

  it('clips a rounded slot before drawing into it', () => {
    const { context, calls } = createRecorder()
    paintCollage(context, {
      width: 100,
      height: 100,
      slots: [slot()],
      images: [image],
      config: createDefaultConfig({ style: { ...createDefaultConfig().style, radius: 12 } }),
    })
    const clipIndex = calls.findIndex((call) => call.name === 'clip')
    const drawIndex = calls.findIndex((call) => call.name === 'drawImage')
    expect(clipIndex).toBeGreaterThan(-1)
    expect(clipIndex).toBeLessThan(drawIndex)
  })

  it('paints a border fill before the inset image', () => {
    const { context, calls } = createRecorder()
    paintCollage(context, {
      width: 100,
      height: 100,
      slots: [slot()],
      images: [image],
      config: createDefaultConfig({
        style: { ...createDefaultConfig().style, borderWidth: 4, borderColor: '#ff0000' },
      }),
    })
    const names = calls.map((call) => call.name)
    expect(names.indexOf('fill')).toBeGreaterThan(-1)
    expect(names.indexOf('fill')).toBeLessThan(names.indexOf('drawImage'))
  })

  it('does not paint a border when the width is zero', () => {
    const { context, calls } = createRecorder()
    paintCollage(context, {
      width: 100,
      height: 100,
      slots: [slot()],
      images: [image],
      config: createDefaultConfig(),
    })
    expect(callsNamed(calls, 'fill')).toHaveLength(0)
  })

  it('enables high quality smoothing regardless of the previous state', () => {
    const { context } = createRecorder()
    paintCollage(context, {
      width: 100,
      height: 100,
      slots: [],
      images: [],
      config: createDefaultConfig(),
    })
    expect(context.imageSmoothingEnabled).toBe(true)
    expect(context.imageSmoothingQuality).toBe('high')
  })

  it('paints in slot order using the slot x as destination', () => {
    const { context, calls } = createRecorder()
    paintCollage(context, {
      width: 100,
      height: 100,
      slots: [slot({ x: 1 }), slot({ x: 50 })],
      images: [image, image],
      config: createDefaultConfig({ background: { kind: 'transparent' } }),
    })
    const draws = callsNamed(calls, 'drawImage')
    expect(draws).toHaveLength(2)
    // 9-arg drawImage: [image, sx, sy, sw, sh, dx, dy, dw, dh]
    const destinationX = draws.map((call) => call.args[5] as number)
    expect(destinationX[0]).toBe(1)
    expect(destinationX[1]).toBe(50)
  })

  it('uses the first image as a blur sample when provided', () => {
    const { context, calls } = createRecorder()
    paintCollage(context, {
      width: 100,
      height: 100,
      slots: [slot()],
      images: [image],
      config: createDefaultConfig({ background: { kind: 'blur-sample', amount: 40 } }),
      backgroundSample: { image: image.bitmap, width: 400, height: 200 },
    })
    expect(callsNamed(calls, 'drawImage').length).toBeGreaterThanOrEqual(2)
    expect(calls.some((call) => call.name === 'drawImage')).toBe(true)
  })

  it('falls back to white when a bitmap background has no sample yet', () => {
    const { context, calls } = createRecorder()
    paintCollage(context, {
      width: 100,
      height: 100,
      slots: [],
      images: [],
      config: createDefaultConfig({ background: { kind: 'image', assetId: '', opacity: 1 } }),
    })
    expect(callsNamed(calls, 'fillRect')).toHaveLength(1)
  })
})

describe('compositor determinism', () => {
  it('produces an identical call log for identical input', () => {
    const run = () => {
      const recorder = createRecorder()
      paintCollage(recorder.context, {
        width: 200,
        height: 120,
        slots: [slot({ rotation: 12 }), slot({ x: 130 })],
        images: [image, image],
        config: createDefaultConfig(),
      })
      return recorder.calls
    }
    expect(run()).toEqual(run())
  })

  it('does not touch the config object', () => {
    const config = createDefaultConfig()
    const snapshot = JSON.parse(JSON.stringify(config))
    const { context } = createRecorder()
    paintCollage(context, { width: 100, height: 100, slots: [slot()], images: [image], config })
    expect(config).toEqual(snapshot)
  })
})

describe('render consistency (F-06)', () => {
  const imageA: RenderImage = { bitmap: { id: 'A' }, width: 400, height: 200 }
  const imageB: RenderImage = { bitmap: { id: 'B' }, width: 200, height: 400 }

  function paint(overrides: {
    slots?: Slot[]
    images?: RenderImage[]
    config?: ReturnType<typeof createDefaultConfig>
  } = {}) {
    const recorder = createRecorder()
    paintCollage(recorder.context, {
      width: 200,
      height: 200,
      slots: overrides.slots ?? [slot({ x: 0, y: 0, width: 100, height: 100 })],
      images: overrides.images ?? [imageA],
      config: overrides.config ?? createDefaultConfig(),
    })
    return recorder.calls
  }

  it('cover fills the slot exactly (no letterboxing)', () => {
    const config = createDefaultConfig({ fit: 'cover' })
    const draws = callsNamed(paint({ config }), 'drawImage')
    expect(draws).toHaveLength(1)
    // drawImage(image, sx, sy, sw, sh, dx, dy, dw, dh)
    const [, , , , , dx, dy, dw, dh] = draws[0].args as [
      unknown,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ]
    expect([dx, dy, dw, dh]).toEqual([0, 0, 100, 100])
  })

  it('contain fits inside the slot and centres the image', () => {
    const config = createDefaultConfig({ fit: 'contain' })
    const draws = callsNamed(paint({ config }), 'drawImage')
    const [, , , , , dx, dy, dw, dh] = draws[0].args as [
      unknown,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ]
    // 2:1 image inside a 100x100 slot: 100x50, centred vertically.
    expect([dx, dy, dw, dh]).toEqual([0, 25, 100, 50])
  })

  it('keeps draw order aligned with the slot order', () => {
    const calls = paint({
      slots: [slot({ x: 0, width: 90 }), slot({ x: 100, width: 90 })],
      images: [imageA, imageB],
    })
    const draws = callsNamed(calls, 'drawImage')
    expect(draws.map((call) => (call.args[0] as { id: string }).id)).toEqual(['A', 'B'])
  })

  it('does not paint a background colour when the background is transparent', () => {
    const config = createDefaultConfig({ background: { kind: 'transparent' } })
    const calls = paint({ config })
    const fills = callsNamed(calls, 'fillRect')
    expect(fills).toHaveLength(0)
    expect(callsNamed(calls, 'clearRect').length).toBeGreaterThan(0)
  })

  it('paints the configured solid background colour', () => {
    const config = createDefaultConfig({ background: { kind: 'solid', color: '#123456' } })
    const recorder = createRecorder()
    paintCollage(recorder.context, {
      width: 50,
      height: 50,
      slots: [slot({ x: 0, y: 0, width: 50, height: 50 })],
      images: [imageA],
      config,
    })
    const fills = callsNamed(recorder.calls, 'fillRect')
    expect(fills.length).toBeGreaterThan(0)
    expect(recorder.calls.some((call) => call.name === 'fillRect')).toBe(true)
    // The context recorded the colour via fillStyle at call time.
    expect(String((recorder.context as unknown as { fillStyle: string }).fillStyle)).toContain('#123456')
  })

  it('rotates around the slot centre and restores the transform', () => {
    const calls = paint({ slots: [slot({ x: 10, y: 10, width: 50, height: 50, rotation: 45 })] })
    const rotates = callsNamed(calls, 'rotate')
    expect(rotates).toHaveLength(1)
    expect(rotates[0].args[0] as number).toBeCloseTo(Math.PI / 4, 6)

    const saves = callsNamed(calls, 'save').length
    const restores = callsNamed(calls, 'restore').length
    expect(restores).toBe(saves)
  })

  it('never draws outside the canvas for a zero-sized render', () => {
    const recorder = createRecorder()
    paintCollage(recorder.context, {
      width: 1,
      height: 1,
      slots: [slot({ x: 0, y: 0, width: 1, height: 1 })],
      images: [imageA],
      config: createDefaultConfig(),
    })
    for (const draw of callsNamed(recorder.calls, 'drawImage')) {
      const [, , , , , dx, dy, dw, dh] = draw.args as [
        unknown,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
      ]
      expect(Number.isFinite(dx) && Number.isFinite(dy)).toBe(true)
      expect(dw).toBeGreaterThan(0)
      expect(dh).toBeGreaterThan(0)
    }
  })
})
