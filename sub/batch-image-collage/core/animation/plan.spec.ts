import { describe, expect, it } from 'vitest'

import { ANIMATION_LIMITS, planAnimation } from './plan'

describe('animation plan (H-02/H-04)', () => {
  it('uses 10fps and 3s by default', () => {
    const plan = planAnimation({ width: 1080, height: 1080 })
    expect(plan.fps).toBe(10)
    expect(plan.durationMs).toBe(3000)
    expect(plan.frames).toBe(30)
    expect(plan.frameDelayMs).toBe(100)
    expect(plan.loop).toBe(0)
    expect(plan.warnings).toEqual([])
  })

  it('computes frames from fps × duration', () => {
    expect(planAnimation({ width: 100, height: 100, fps: 24, durationMs: 2000 }).frames).toBe(48)
    expect(planAnimation({ width: 100, height: 100, fps: 5, durationMs: 1000 }).frames).toBe(5)
  })

  it('clamps fps, duration and loop, and says so', () => {
    const plan = planAnimation({ width: 100, height: 100, fps: 90, durationMs: 60_000, loop: 99 })
    expect(plan.fps).toBe(ANIMATION_LIMITS.maxFps)
    expect(plan.durationMs).toBe(ANIMATION_LIMITS.maxDurationMs)
    expect(plan.loop).toBe(ANIMATION_LIMITS.maxLoop)
    expect(plan.warnings).toEqual(expect.arrayContaining(['fps-clamped', 'duration-clamped', 'loop-clamped']))
  })

  it('never exceeds the frame cap', () => {
    const plan = planAnimation({ width: 16, height: 16, fps: 30, durationMs: 10_000 })
    expect(plan.frames).toBeLessThanOrEqual(ANIMATION_LIMITS.maxFrames)
    expect(plan.warnings).toContain('frames-clamped')
  })

  it('shrinks frames when the frames would not fit in memory', () => {
    const plan = planAnimation({ width: 4096, height: 4096, fps: 10, durationMs: 10_000 })
    expect(plan.frames).toBeLessThan(ANIMATION_LIMITS.maxFrames)
    expect(plan.bytes).toBeLessThanOrEqual(ANIMATION_LIMITS.maxBytes)
    expect(plan.warnings).toContain('memory-clamped')
  })

  it('treats garbage input as defaults instead of throwing', () => {
    for (const value of [Number.NaN, Number.POSITIVE_INFINITY, -5, 'x' as unknown as number]) {
      const plan = planAnimation({ width: 100, height: 100, fps: value, durationMs: value, loop: value })
      expect(Number.isFinite(plan.frames)).toBe(true)
      expect(plan.frames).toBeGreaterThanOrEqual(1)
      expect(plan.fps).toBeGreaterThanOrEqual(ANIMATION_LIMITS.minFps)
    }
  })

  it('keeps the delay at least one frame tick', () => {
    const plan = planAnimation({ width: 100, height: 100, fps: 1 })
    expect(plan.frameDelayMs).toBe(1000)
  })
})

describe('encode time budget (H-04)', () => {
  it('estimates encode time from pixels, not from frame count alone', () => {
    const small = planAnimation({ width: 200, height: 200, fps: 10, durationMs: 1000 })
    const large = planAnimation({ width: 2000, height: 2000, fps: 10, durationMs: 1000 })
    expect(large.estimatedEncodeMs).toBeGreaterThan(small.estimatedEncodeMs * 10)
  })

  it('clamps frames so the estimate stays under the ceiling', () => {
    // On a slow device the encoder is the binding constraint, so the planner accepts
    // an override to model that without changing production constants.
    const plan = planAnimation({ width: 1080, height: 1080, fps: 30, durationMs: 10_000 }, { pixelsPerMs: 2_000 })
    expect(plan.estimatedEncodeMs).toBeLessThanOrEqual(ANIMATION_LIMITS.maxEncodeMs)
    expect(plan.warnings).toContain('time-clamped')
    expect(plan.frames).toBeGreaterThanOrEqual(1)
  })

  it('4096² is limited by memory first, and time still holds', () => {
    const plan = planAnimation({ width: 4096, height: 4096, fps: 30, durationMs: 10_000 })
    expect(plan.warnings).toContain('memory-clamped')
    expect(plan.estimatedEncodeMs).toBeLessThanOrEqual(ANIMATION_LIMITS.maxEncodeMs)
  })

  it('a realistic 1080p three-second loop fits without warnings', () => {
    const plan = planAnimation({ width: 1080, height: 1080, fps: 10, durationMs: 3000 })
    expect(plan.frames).toBe(30)
    expect(plan.estimatedEncodeMs).toBeLessThanOrEqual(ANIMATION_LIMITS.maxEncodeMs)
    expect(plan.warnings).toEqual([])
  })
})
