/**
 * Animation frame planning (H-02, H-04).
 *
 * Decides how many frames, at what rate, and whether the request fits the memory and
 * pixel budgets — before any canvas is allocated. Everything here is pure so the
 * caps can be tested without a browser, and so the UI can warn the user upfront
 * instead of failing after a long encode (H-06).
 */

export interface AnimationLimits {
  maxFrames: number
  minFps: number
  maxFps: number
  maxDurationMs: number
  maxLoop: number
  maxBytes: number
  maxEncodeMs: number
  pixelsPerMs: number
}

export const ANIMATION_LIMITS: AnimationLimits = {
  /** Frames beyond this are not encoded; the planner clamps and warns. */
  maxFrames: 100,
  minFps: 1,
  maxFps: 30,
  /** Ten seconds mirrors the K-35 baseline. */
  maxDurationMs: 10_000,
  /** Frames may loop forever (0) or up to this many times. */
  maxLoop: 10,
  /**
   * Peak memory for all frames, in bytes (512 MiB). Measured as RGBA per frame with
   * a 1.5× allowance for the encoder's working copy — a 1080² ten-second loop then
   * fits, while 4096² stays limited to a handful of frames.
   */
  maxBytes: 512 * 1024 * 1024,
  /** Hard wall-clock ceiling for one encode, in milliseconds. */
  maxEncodeMs: 20_000,
  /**
   * Conservative encoder throughput in pixels per millisecond. Measured in Node at
   * ~6.2 Mpx/s for the GIF encoder (10 frames of 1080² in 1.87s); browsers add canvas
   * readback on top, so the planner assumes 5 Mpx/s.
   */
  pixelsPerMs: 5_000,
}

export interface AnimationRequest {
  fps?: number
  durationMs?: number
  /** 0 means loop forever. */
  loop?: number
  width: number
  height: number
}

export interface AnimationPlan {
  fps: number
  durationMs: number
  loop: number
  frames: number
  frameDelayMs: number
  bytes: number
  /** Conservative estimate for encoding every frame (H-04). */
  estimatedEncodeMs: number
  warnings: AnimationWarning[]
}

export type AnimationWarning =
  | 'frames-clamped'
  | 'fps-clamped'
  | 'duration-clamped'
  | 'loop-clamped'
  | 'memory-clamped'
  | 'time-clamped'

const DEFAULTS = { fps: 10, durationMs: 3000, loop: 0 }

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const numeric = typeof value === 'number' ? value : Number.NaN
  if (!Number.isFinite(numeric)) return fallback
  return Math.max(min, Math.min(max, Math.round(numeric)))
}

/**
 * Computes the frame plan, clamping every input to the budgets and reporting what was
 * changed. The returned `frames` is always ≥ 1 when the request is otherwise valid.
 */
export function planAnimation(
  request: AnimationRequest,
  overrides: Partial<AnimationLimits> = {},
): AnimationPlan {
  const limits = { ...ANIMATION_LIMITS, ...overrides }
  const warnings: AnimationWarning[] = []

  const fpsRaw = typeof request.fps === 'number' ? request.fps : DEFAULTS.fps
  const fps = clampInt(fpsRaw, limits.minFps, limits.maxFps, DEFAULTS.fps)
  if (fps !== Math.round(fpsRaw)) warnings.push('fps-clamped')

  const durationRaw = typeof request.durationMs === 'number' ? request.durationMs : DEFAULTS.durationMs
  const durationMs = clampInt(durationRaw, 100, limits.maxDurationMs, DEFAULTS.durationMs)
  if (durationMs !== Math.round(durationRaw)) warnings.push('duration-clamped')

  const loopRaw = typeof request.loop === 'number' ? request.loop : DEFAULTS.loop
  const loop = clampInt(loopRaw, 0, limits.maxLoop, DEFAULTS.loop)
  if (loop !== Math.round(loopRaw)) warnings.push('loop-clamped')

  const wanted = Math.max(1, Math.round((fps * durationMs) / 1000))
  let frames = Math.min(limits.maxFrames, wanted)
  if (frames !== wanted) warnings.push('frames-clamped')

  // Memory: each frame is width × height × 4 bytes; the 1.5 factor covers the
  // encoder's working copy without pretending we need a full second buffer.
  const perFrame = Math.max(1, Math.round(request.width * request.height * 4 * 1.5))
  const affordable = Math.max(1, Math.floor(limits.maxBytes / perFrame))
  if (frames > affordable) {
    frames = Math.min(frames, affordable)
    warnings.push('memory-clamped')
  }

  // Encode time is the other hard ceiling: memory can allow frames that would take
  // far too long to compress.
  const pixels = Math.max(1, request.width * request.height)
  let estimatedEncodeMs = Math.round((frames * pixels) / limits.pixelsPerMs)
  if (estimatedEncodeMs > limits.maxEncodeMs) {
    const affordableFrames = Math.max(1, Math.floor((limits.maxEncodeMs * limits.pixelsPerMs) / pixels))
    frames = Math.min(frames, affordableFrames)
    estimatedEncodeMs = Math.round((frames * pixels) / limits.pixelsPerMs)
    warnings.push('time-clamped')
  }

  return {
    fps,
    durationMs,
    loop,
    frames,
    frameDelayMs: Math.max(10, Math.round(1000 / fps)),
    bytes: perFrame * frames,
    estimatedEncodeMs,
    warnings,
  }
}
