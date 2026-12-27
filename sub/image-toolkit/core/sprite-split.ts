import { ToolkitError } from './errors'
import type { ConfigWarning } from './exif'

export const MAX_SPRITE_FRAMES = 128
export const MAX_SPRITE_TOTAL_PIXELS = 64_000_000
const NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,59}$/
const RESERVED_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i

export interface SpriteFrame {
  name: string
  x: number
  y: number
  w: number
  h: number
}

export interface SpriteSplitConfig {
  frames: SpriteFrame[]
}

export const DEFAULT_SPRITE_SPLIT_CONFIG: SpriteSplitConfig = { frames: [] }

function plainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function spriteOutputName(frame: Pick<SpriteFrame, 'name'>): string {
  return `${frame.name.replace(/\.png$/i, '')}.png`
}

/** Strict frame schema: exact keys {name,x,y,w,h}, safe names, integer non-negative coordinates, bounded count. */
export function validateSpriteFrames(input: unknown): SpriteFrame[] {
  if (!Array.isArray(input)) throw new ToolkitError('SPRITE-1010', 'frames must be an array')
  if (input.length < 1 || input.length > MAX_SPRITE_FRAMES) {
    throw new ToolkitError('SPRITE-1010', `frames must contain 1-${MAX_SPRITE_FRAMES} entries`)
  }
  const frames: SpriteFrame[] = []
  const usedNames = new Set<string>()
  for (const raw of input) {
    if (!plainObject(raw)) throw new ToolkitError('SPRITE-1010', 'each frame must be a JSON object')
    const keys = Object.keys(raw)
    if (keys.length !== 5 || !['name', 'x', 'y', 'w', 'h'].every((key) => key in raw)) {
      throw new ToolkitError('SPRITE-1010', 'frame must contain exactly name, x, y, w and h')
    }
    const { name, x, y, w, h } = raw
    if (typeof name !== 'string' || !NAME_PATTERN.test(name) || name.includes('..') || name.endsWith('.')) {
      throw new ToolkitError('SPRITE-1010', 'frame name must be a safe ASCII basename')
    }
    const stem = name.replace(/\.png$/i, '').split('.')[0]
    if (RESERVED_NAME.test(stem)) throw new ToolkitError('SPRITE-1010', 'frame name is reserved')
    if (![x, y, w, h].every((value) => Number.isSafeInteger(value))) {
      throw new ToolkitError('SPRITE-1010', 'frame coordinates must be integers')
    }
    if ((x as number) < 0 || (y as number) < 0 || (w as number) < 1 || (h as number) < 1) {
      throw new ToolkitError('SPRITE-1010', 'frame coordinates are out of range')
    }
    const frame: SpriteFrame = { name, x: x as number, y: y as number, w: w as number, h: h as number }
    const outputName = spriteOutputName(frame).toLowerCase()
    if (usedNames.has(outputName)) throw new ToolkitError('SPRITE-1010', `duplicate frame name: ${name}`)
    usedNames.add(outputName)
    frames.push(frame)
  }
  return frames
}

/** Strict JSON document schema for the UI/API frame table: exactly {"frames":[...]}. */
export function parseSpriteConfigText(text: string): SpriteSplitConfig {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new ToolkitError('SPRITE-1010', 'frame table JSON is invalid')
  }
  if (!plainObject(parsed) || Object.keys(parsed).length !== 1 || !('frames' in parsed)) {
    throw new ToolkitError('SPRITE-1010', 'frame table must be {"frames":[...]}')
  }
  return { frames: validateSpriteFrames(parsed.frames) }
}

export function normalizeSpriteSplitConfig(
  input: unknown,
  base: SpriteSplitConfig = DEFAULT_SPRITE_SPLIT_CONFIG,
): { config: SpriteSplitConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config: SpriteSplitConfig = { frames: [...base.frames] }
  if (input === undefined || input === null) return { config, warnings }
  if (!plainObject(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  if (input.frames !== undefined) {
    try {
      config.frames = validateSpriteFrames(input.frames)
    } catch (error) {
      config.frames = []
      warnings.push({ field: 'frames', reason: error instanceof Error ? error.message : 'invalid-frame-table' })
    }
  }
  return { config, warnings }
}

/** Validates decoded sheet bounds and the total output pixel budget. */
export function validateSpriteFrameBounds(frames: SpriteFrame[], sheetWidth: number, sheetHeight: number): number {
  let total = 0
  for (const frame of frames) {
    if (frame.x + frame.w > sheetWidth || frame.y + frame.h > sheetHeight) {
      throw new ToolkitError('SPRITE-1009', `frame ${frame.name} exceeds sprite sheet bounds ${sheetWidth}x${sheetHeight}`)
    }
    total += frame.w * frame.h
    if (total > MAX_SPRITE_TOTAL_PIXELS) {
      throw new ToolkitError('SPRITE-1004', `total cropped pixels exceed ${MAX_SPRITE_TOTAL_PIXELS}`)
    }
  }
  return total
}

export function cropSpriteFrame(
  data: Uint8ClampedArray | Uint8Array,
  sheetWidth: number,
  sheetHeight: number,
  frame: SpriteFrame,
): { data: Uint8ClampedArray; width: number; height: number } {
  if (
    !Number.isInteger(sheetWidth) || !Number.isInteger(sheetHeight) || sheetWidth < 1 || sheetHeight < 1 ||
    data.length < sheetWidth * sheetHeight * 4
  ) {
    throw new Error('invalid sprite sheet pixels')
  }
  validateSpriteFrameBounds([frame], sheetWidth, sheetHeight)
  const out = new Uint8ClampedArray(frame.w * frame.h * 4)
  for (let y = 0; y < frame.h; y += 1) {
    const srcStart = ((frame.y + y) * sheetWidth + frame.x) * 4
    out.set(data.subarray(srcStart, srcStart + frame.w * 4), y * frame.w * 4)
  }
  return { data: out, width: frame.w, height: frame.h }
}
