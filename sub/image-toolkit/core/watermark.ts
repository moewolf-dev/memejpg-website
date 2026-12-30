import { normalizeHexColor } from './color'
import type { ConfigWarning } from './exif'

export type WatermarkType = 'text' | 'image'
export type WatermarkPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center'

export interface WatermarkConfig {
  type: WatermarkType
  text: string
  fontSize: number
  color: string
  opacity: number
  rotation: number
  position: WatermarkPosition
  tile: boolean
  scale: number
}

export const WATERMARK_POSITIONS: WatermarkPosition[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right', 'center']
export const MAX_WATERMARK_TEXT = 200
export const DEFAULT_WATERMARK_CONFIG: WatermarkConfig = {
  type: 'text',
  text: 'MemeJPG',
  fontSize: 32,
  color: '#ffffff',
  opacity: 50,
  rotation: 0,
  position: 'bottom-right',
  tile: false,
  scale: 25,
}

function clampNumber(value: unknown, min: number, max: number, field: string, warnings: ConfigWarning[]): number | null {
  const number = Number(value)
  if (!Number.isFinite(number)) {
    warnings.push({ field, reason: 'expected-number' })
    return null
  }
  const rounded = field === 'rotation' ? Math.round(Math.min(180, Math.max(-180, number))) : Math.round(Math.min(max, Math.max(min, number)))
  if (rounded !== number) warnings.push({ field, reason: field === 'rotation' ? 'clamped--180-180' : `clamped-${min}-${max}` })
  return rounded
}

export function normalizeWatermarkConfig(
  input: unknown,
  base: WatermarkConfig = DEFAULT_WATERMARK_CONFIG,
): { config: WatermarkConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input === undefined || input === null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.type !== undefined) {
    if (patch.type === 'text' || patch.type === 'image') config.type = patch.type
    else warnings.push({ field: 'type', reason: 'expected-text-or-image' })
  }
  if (patch.text !== undefined) {
    const raw = typeof patch.text === 'string' ? patch.text : ''
    const trimmed = raw.trim()
    if (typeof patch.text !== 'string') warnings.push({ field: 'text', reason: 'expected-string' })
    else if (trimmed.length > MAX_WATERMARK_TEXT) warnings.push({ field: 'text', reason: `clamped-${MAX_WATERMARK_TEXT}` })
    config.text = trimmed.slice(0, MAX_WATERMARK_TEXT)
  }
  if (patch.fontSize !== undefined) {
    const value = clampNumber(patch.fontSize, 8, 200, 'fontSize', warnings)
    if (value !== null) config.fontSize = value
  }
  if (patch.color !== undefined) {
    const color = normalizeHexColor(patch.color)
    if (color) config.color = color
    else warnings.push({ field: 'color', reason: 'expected-hex-color' })
  }
  if (patch.opacity !== undefined) {
    const value = clampNumber(patch.opacity, 0, 100, 'opacity', warnings)
    if (value !== null) config.opacity = value
  }
  if (patch.rotation !== undefined) {
    const value = clampNumber(patch.rotation, -180, 180, 'rotation', warnings)
    if (value !== null) config.rotation = value
  }
  if (patch.position !== undefined) {
    if (WATERMARK_POSITIONS.includes(patch.position as WatermarkPosition)) config.position = patch.position as WatermarkPosition
    else warnings.push({ field: 'position', reason: 'expected-known-position' })
  }
  if (patch.tile !== undefined) {
    if (typeof patch.tile === 'boolean') config.tile = patch.tile
    else warnings.push({ field: 'tile', reason: 'expected-boolean' })
  }
  if (patch.scale !== undefined) {
    const value = clampNumber(patch.scale, 5, 200, 'scale', warnings)
    if (value !== null) config.scale = value
  }
  return { config, warnings }
}

export interface WatermarkPlacement {
  x: number
  y: number
}

/** Computes top-left stamp positions for corner/center placement or a balanced tiled grid. */
export function watermarkPlacements(
  canvasWidth: number,
  canvasHeight: number,
  stampWidth: number,
  stampHeight: number,
  config: Pick<WatermarkConfig, 'position' | 'tile'>,
): WatermarkPlacement[] {
  if (config.tile) {
    const gap = Math.max(16, Math.round(Math.min(stampWidth, stampHeight) * 0.6))
    const cols = Math.max(1, Math.ceil((canvasWidth + gap) / (stampWidth + gap)))
    const rows = Math.max(1, Math.ceil((canvasHeight + gap) / (stampHeight + gap)))
    const startX = Math.round((canvasWidth - (cols * stampWidth + (cols - 1) * gap)) / 2)
    const startY = Math.round((canvasHeight - (rows * stampHeight + (rows - 1) * gap)) / 2)
    const output: WatermarkPlacement[] = []
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        output.push({ x: startX + col * (stampWidth + gap), y: startY + row * (stampHeight + gap) })
      }
    }
    return output
  }
  const margin = Math.max(8, Math.round(Math.min(canvasWidth, canvasHeight) * 0.04))
  const left = margin
  const right = Math.max(margin, canvasWidth - stampWidth - margin)
  const top = margin
  const bottom = Math.max(margin, canvasHeight - stampHeight - margin)
  const centerX = Math.round((canvasWidth - stampWidth) / 2)
  const centerY = Math.round((canvasHeight - stampHeight) / 2)
  switch (config.position) {
    case 'top-left':
      return [{ x: left, y: top }]
    case 'top-right':
      return [{ x: right, y: top }]
    case 'bottom-left':
      return [{ x: left, y: bottom }]
    case 'center':
      return [{ x: centerX, y: centerY }]
    default:
      return [{ x: right, y: bottom }]
  }
}
