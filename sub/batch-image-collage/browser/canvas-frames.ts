/**
 * Frame capture for animated export (H-03/H-04).
 *
 * The canvas is painted once per frame and read back immediately, so peak memory is
 * one frame plus the accumulated list — which is what the planner's budget assumes.
 * Reading is explicit (`getImageData`) so a canvas that cannot be read fails here,
 * with a clear message, instead of producing a black animation.
 */

export interface FrameSource {
  width: number
  height: number
}

export type PaintFrame = (frameIndex: number) => void

export interface CapturedFrame {
  data: Uint8ClampedArray
  delayMs: number
}

export class FrameCaptureError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FrameCaptureError'
  }
}

/**
 * Paints and captures `count` frames. `context` is the 2D context of a canvas sized
 * to `source`; the caller keeps ownership of the canvas.
 */
export function captureFrames(
  context: CanvasRenderingContext2D,
  source: FrameSource,
  count: number,
  delayMs: number,
  paint: PaintFrame,
): CapturedFrame[] {
  if (count < 1) throw new FrameCaptureError('frame count must be at least 1')
  if (source.width < 1 || source.height < 1) throw new FrameCaptureError('canvas has no area')

  const frames: CapturedFrame[] = []
  for (let index = 0; index < count; index += 1) {
    context.clearRect(0, 0, source.width, source.height)
    paint(index)
    let image: ImageData
    try {
      image = context.getImageData(0, 0, source.width, source.height)
    } catch (error) {
      throw new FrameCaptureError(`canvas cannot be read back: ${error instanceof Error ? error.message : String(error)}`)
    }
    frames.push({ data: image.data, delayMs })
  }
  return frames
}
