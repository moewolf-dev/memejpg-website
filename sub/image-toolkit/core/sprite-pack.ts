import { ToolkitError } from './errors'
import type { SpriteFrame } from './sprite-split'
import type { ConfigWarning } from './exif'

export const MAX_SPRITE_PACK_FILES = 20
export const MAX_SPRITE_PACK_WIDTH = 8192
export const MAX_SPRITE_PACK_PIXELS = 16_777_216
export const MAX_SPRITE_PACK_PADDING = 16
const RESERVED_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i

export interface SpritePackConfig {
  maxWidth: number
  padding: number
}

export const DEFAULT_SPRITE_PACK_CONFIG: SpritePackConfig = { maxWidth: 2048, padding: 0 }

export function normalizeSpritePackConfig(
  input: unknown,
  base: SpritePackConfig = DEFAULT_SPRITE_PACK_CONFIG,
): { config: SpritePackConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.maxWidth !== undefined) {
    const value = Number(patch.maxWidth)
    if (!Number.isFinite(value)) warnings.push({ field: 'maxWidth', reason: 'expected-number' })
    else {
      const clamped = Math.round(Math.min(MAX_SPRITE_PACK_WIDTH, Math.max(4, value)))
      if (clamped !== value) warnings.push({ field: 'maxWidth', reason: 'clamped-4-8192' })
      config.maxWidth = clamped
    }
  }
  if (patch.padding !== undefined) {
    const value = Number(patch.padding)
    if (!Number.isFinite(value)) warnings.push({ field: 'padding', reason: 'expected-number' })
    else {
      const clamped = Math.round(Math.min(MAX_SPRITE_PACK_PADDING, Math.max(0, value)))
      if (clamped !== value) warnings.push({ field: 'padding', reason: 'clamped-0-16' })
      config.padding = clamped
    }
  }
  return { config, warnings }
}

export interface SpritePackInput {
  name: string
  width: number
  height: number
  data: Uint8ClampedArray | Uint8Array
}

export interface PickedSpriteFrame extends SpriteFrame {
  index: number
}

export interface SpritePackResult {
  width: number
  height: number
  data: Uint8ClampedArray
  frames: SpriteFrame[]
  sourceCount: number
  padding: number
  maxWidth: number
}

export function safeSpritePackName(raw: string, used: Set<string>): string {
  let stem = raw
    .replace(/\.[^.]+$/, '')
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .replace(/^[^A-Za-z0-9]+/, '')
    .replace(/\.+$/, '')
    .slice(0, 48)
  if (stem === '') stem = 'sprite'
  if (RESERVED_NAME.test(stem.split('.')[0])) stem = `s_${stem.slice(0, 46)}`
  let name = stem
  let suffix = 2
  while (used.has(name.toLowerCase())) {
    name = `${stem}-${suffix}`
    suffix += 1
  }
  used.add(name.toLowerCase())
  return name
}

/** Deterministic shelf packing (height descending, width descending, input index) with safe unique frame names. */
export function packSprites(sprites: SpritePackInput[], rawConfig: SpritePackConfig): SpritePackResult {
  if (sprites.length < 1 || sprites.length > MAX_SPRITE_PACK_FILES) {
    throw new ToolkitError('PACK-1001', `sprite-pack accepts 1-${MAX_SPRITE_PACK_FILES} input images`)
  }
  const { config } = normalizeSpritePackConfig(rawConfig)
  const usedNames = new Set<string>()
  const names = sprites.map((sprite) => safeSpritePackName(sprite.name, usedNames))
  for (const sprite of sprites) {
    if (!Number.isInteger(sprite.width) || !Number.isInteger(sprite.height) || sprite.width < 1 || sprite.height < 1 || sprite.data.length < sprite.width * sprite.height * 4) {
      throw new ToolkitError('PACK-1001', 'invalid sprite pixels')
    }
    if (sprite.width > config.maxWidth) throw new ToolkitError('PACK-1004', `sprite ${sprite.name} exceeds maxWidth ${config.maxWidth}`)
  }
  const order = sprites.map((sprite, index) => ({ width: sprite.width, height: sprite.height, index }))
  order.sort((a, b) => b.height - a.height || b.width - a.width || a.index - b.index)
  const placements = new Array<PickedSpriteFrame>(sprites.length)
  let x = 0
  let y = 0
  let rowHeight = 0
  let atlasWidth = 0
  for (const item of order) {
    if (x > 0 && x + item.width > config.maxWidth) {
      y += rowHeight + config.padding
      x = 0
      rowHeight = 0
    }
    placements[item.index] = { name: names[item.index], x, y, w: item.width, h: item.height, index: item.index }
    x += item.width
    atlasWidth = Math.max(atlasWidth, x)
    rowHeight = Math.max(rowHeight, item.height)
    x += config.padding
  }
  const atlasHeight = y + rowHeight
  if (atlasWidth > MAX_SPRITE_PACK_WIDTH || atlasHeight > MAX_SPRITE_PACK_WIDTH || atlasWidth * atlasHeight > MAX_SPRITE_PACK_PIXELS) {
    throw new ToolkitError('PACK-1004', 'atlas exceeds 8192 px or 16,777,216 pixels')
  }
  const data = new Uint8ClampedArray(atlasWidth * atlasHeight * 4)
  for (const frame of placements) {
    const sprite = sprites[frame.index]
    for (let row = 0; row < frame.h; row += 1) {
      const src = row * frame.w * 4
      const dst = ((frame.y + row) * atlasWidth + frame.x) * 4
      data.set(sprite.data.subarray(src, src + frame.w * 4), dst)
    }
  }
  return {
    width: atlasWidth,
    height: atlasHeight,
    data,
    frames: placements.map(({ name, x: fx, y: fy, w, h }) => ({ name, x: fx, y: fy, w, h })),
    sourceCount: sprites.length,
    padding: config.padding,
    maxWidth: config.maxWidth,
  }
}
