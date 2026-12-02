import { describe, expect, it } from 'vitest'

import { FrameCaptureError, captureFrames } from './canvas-frames'

function fakeContext(options: { readable?: boolean } = {}): {
  context: CanvasRenderingContext2D
  painted: number[]
  clears: number[]
} {
  const painted: number[] = []
  const clears: number[] = []
  const context = {
    clearRect: () => {
      clears.push(1)
    },
    getImageData: () => {
      if (options.readable === false) throw new Error('SecurityError')
      return { data: new Uint8ClampedArray(4 * 2) }
    },
  } as unknown as CanvasRenderingContext2D
  return { context, painted, clears }
}

describe('frame capture (H-03)', () => {
  it('paints and captures every frame in order', () => {
    const { context, painted } = fakeContext()
    const seen: number[] = []
    const frames = captureFrames(context, { width: 2, height: 1 }, 3, 100, (index) => {
      seen.push(index)
      painted.push(index)
    })

    expect(seen).toEqual([0, 1, 2])
    expect(frames).toHaveLength(3)
    expect(frames.every((frame) => frame.delayMs === 100)).toBe(true)
    expect(frames[0].data).toBeInstanceOf(Uint8ClampedArray)
  })

  it('clears before each paint so frames do not accumulate', () => {
    const { context, clears } = fakeContext()
    captureFrames(context, { width: 2, height: 1 }, 4, 50, () => undefined)
    expect(clears).toHaveLength(4)
  })

  it('reports an unreadable canvas instead of returning black frames', () => {
    const { context } = fakeContext({ readable: false })
    expect(() => captureFrames(context, { width: 2, height: 1 }, 1, 100, () => undefined)).toThrow(FrameCaptureError)
  })

  it('rejects a zero-sized canvas and a zero frame count', () => {
    const { context } = fakeContext()
    expect(() => captureFrames(context, { width: 0, height: 1 }, 1, 100, () => undefined)).toThrow(/no area/)
    expect(() => captureFrames(context, { width: 2, height: 1 }, 0, 100, () => undefined)).toThrow(/at least 1/)
  })
})
