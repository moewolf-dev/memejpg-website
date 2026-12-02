/**
 * Frame-to-frame strategy (H-03).
 *
 * The rule the product promises is explicit rather than emergent: either the layout
 * stays put and the images travel through the slots ("slide"), or the whole
 * composition is re-derived from a new seed each frame ("reshuffle"). Reshuffle only
 * means something for layouts that consume the seed, so it degrades to slide
 * elsewhere — and says so, instead of pretending it did something.
 */

export type MotionMode = 'slide' | 'reshuffle'

export interface FrameMotion {
  /** What will actually happen, after degradation. */
  mode: MotionMode
  /** True when the requested mode was not possible and slide is used instead. */
  degraded: boolean
}

export const FRAME_SEED_MIX = 0x9e3779b1

/**
 * Decides the effective motion mode for a layout.
 */
export function resolveMotion(requested: MotionMode, layoutSeedSensitive: boolean): FrameMotion {
  if (requested === 'reshuffle' && !layoutSeedSensitive) return { mode: 'slide', degraded: true }
  return { mode: requested, degraded: false }
}

/**
 * Rotates the candidate list for a frame. The rotation is a shift by one per frame,
 * so consecutive frames differ by exactly one slot — an animation that keeps every
 * image on screen instead of flashing whole new sets.
 */
export function slideCandidates<T>(candidates: readonly T[], frameIndex: number): T[] {
  if (candidates.length <= 1) return [...candidates]
  const offset = ((frameIndex % candidates.length) + candidates.length) % candidates.length
  return [...candidates.slice(offset), ...candidates.slice(0, offset)]
}

/** Per-frame seed for the reshuffle mode; frame 0 keeps the base seed. */
export function frameSeed(seed: number, frameIndex: number): number {
  if (frameIndex === 0) return seed >>> 0
  return (seed + frameIndex * FRAME_SEED_MIX) >>> 0
}
