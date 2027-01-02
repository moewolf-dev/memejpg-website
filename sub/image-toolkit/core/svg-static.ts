import { ToolkitError } from './errors'

/**
 * Strict static SVG subset parser and canonical serializer shared by
 * svg-rasterize (#16) and svg-optimize (#17).
 *
 * Independent implementation: no DOM parser, no innerHTML, no third-party SVG
 * library and no network/resource loading. Only a finite static geometry subset
 * is accepted; scripts, event handlers, external references, CSS, embedded
 * images, animation, DTD/entities and unknown namespaces are rejected.
 */

export const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'
export const MAX_SVG_BYTES = 2 * 1024 * 1024
export const MAX_SVG_DEPTH = 16
export const MAX_SVG_NODES = 5000
export const MAX_SVG_ATTRIBUTES = 32
export const MAX_SVG_PATH_COMMANDS = 100_000
export const MAX_SVG_PATH_COORDS = 500_000
export const MAX_SVG_POLY_POINTS = 100_000
export const MAX_SVG_COORD = 1_000_000
export const MAX_SVG_RASTER_EDGE = 4096
export const MAX_SVG_RASTER_PIXELS = 8_000_000
export const MAX_SVG_RASTER_OPERATIONS = 200_000_000
export const SVG_FILL_RULES = ['nonzero', 'evenodd'] as const
export const SVG_LINE_CAPS = ['butt', 'round', 'square'] as const
export const SVG_LINE_JOINS = ['miter', 'round', 'bevel'] as const

export type SvgFillRule = (typeof SVG_FILL_RULES)[number]
export type SvgLineCap = (typeof SVG_LINE_CAPS)[number]
export type SvgLineJoin = (typeof SVG_LINE_JOINS)[number]

export interface Rgba {
  r: number
  g: number
  b: number
  a: number
}

export interface SvgPaintStyle {
  fill: Rgba | null
  fillRule: SvgFillRule
  fillOpacity: number
  stroke: Rgba | null
  strokeWidth: number
  strokeOpacity: number
  strokeLinecap: SvgLineCap
  strokeLinejoin: SvgLineJoin
}

export interface SvgPoint {
  x: number
  y: number
}

export type SvgPathCommand =
  | { cmd: 'M'; x: number; y: number }
  | { cmd: 'L'; x: number; y: number }
  | { cmd: 'C'; x1: number; y1: number; x2: number; y2: number; x: number; y: number }
  | { cmd: 'Q'; x1: number; y1: number; x: number; y: number }
  | { cmd: 'A'; rx: number; ry: number; rotation: number; largeArc: boolean; sweep: boolean; x: number; y: number }
  | { cmd: 'Z' }

interface SvgShapeBase {
  paint: SvgPaintStyle
  opacity: number
}

export interface SvgPathShape extends SvgShapeBase {
  type: 'path'
  commands: SvgPathCommand[]
}

export interface SvgRectShape extends SvgShapeBase {
  type: 'rect'
  x: number
  y: number
  width: number
  height: number
}

export interface SvgCircleShape extends SvgShapeBase {
  type: 'circle'
  cx: number
  cy: number
  r: number
}

export interface SvgEllipseShape extends SvgShapeBase {
  type: 'ellipse'
  cx: number
  cy: number
  rx: number
  ry: number
}

export interface SvgLineShape extends SvgShapeBase {
  type: 'line'
  x1: number
  y1: number
  x2: number
  y2: number
}

export interface SvgPolylineShape extends SvgShapeBase {
  type: 'polyline'
  points: SvgPoint[]
}

export interface SvgPolygonShape extends SvgShapeBase {
  type: 'polygon'
  points: SvgPoint[]
}

export type SvgShape =
  | SvgPathShape
  | SvgRectShape
  | SvgCircleShape
  | SvgEllipseShape
  | SvgLineShape
  | SvgPolylineShape
  | SvgPolygonShape

export interface SvgGroupNode {
  type: 'g'
  opacity: number
  children: SvgNode[]
}

export type SvgNode = SvgGroupNode | SvgShape

export interface SvgViewBox {
  x: number
  y: number
  width: number
  height: number
}

export interface SvgDocument {
  width: number
  height: number
  viewBox: SvgViewBox
  opacity: number
  children: SvgNode[]
  stats: {
    sourceBytes: number
    commentsRemoved: number
    metadataRemoved: number
    nodes: number
    shapes: number
    groups: number
    commands: number
    coords: number
    attributes: number
  }
}

export interface ParseSvgOptions {
  errorPrefix?: 'SVGRASTER' | 'SVGOPT'
}

export const DEFAULT_SVG_PAINT: SvgPaintStyle = {
  fill: { r: 0, g: 0, b: 0, a: 1 },
  fillRule: 'nonzero',
  fillOpacity: 1,
  stroke: null,
  strokeWidth: 1,
  strokeOpacity: 1,
  strokeLinecap: 'butt',
  strokeLinejoin: 'miter',
}

const NAMED_COLORS: Record<string, string> = {
  black: '#000000',
  white: '#ffffff',
  red: '#ff0000',
  green: '#008000',
  lime: '#00ff00',
  blue: '#0000ff',
  yellow: '#ffff00',
  cyan: '#00ffff',
  aqua: '#00ffff',
  magenta: '#ff00ff',
  fuchsia: '#ff00ff',
  gray: '#808080',
  grey: '#808080',
  silver: '#c0c0c0',
  maroon: '#800000',
  olive: '#808000',
  purple: '#800080',
  teal: '#008080',
  navy: '#000080',
  orange: '#ffa500',
}

const SHAPE_ATTRS: Record<string, string[]> = {
  path: ['d'],
  rect: ['x', 'y', 'width', 'height'],
  circle: ['cx', 'cy', 'r'],
  ellipse: ['cx', 'cy', 'rx', 'ry'],
  line: ['x1', 'y1', 'x2', 'y2'],
  polyline: ['points'],
  polygon: ['points'],
}

const PAINT_ATTRS = [
  'fill',
  'fill-rule',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-opacity',
  'stroke-linecap',
  'stroke-linejoin',
  'opacity',
]

function fail(prefix: 'SVGRASTER' | 'SVGOPT', code: '1001' | '1002' | '1003' | '1004', message: string): never {
  throw new ToolkitError(`${prefix}-${code}`, message)
}

function isWhitespace(char: string): boolean {
  return char === ' ' || char === '\t' || char === '\n' || char === '\r' || char === '\f'
}

export function formatSvgNumber(value: number, precision: number): string {
  const digits = Math.max(0, Math.min(6, Math.trunc(precision)))
  if (!Number.isFinite(value)) return '0'
  const factor = 10 ** digits
  const rounded = Math.round(value * factor) / factor
  if (Math.abs(rounded) < 1e-12) return '0'
  if (Number.isInteger(rounded)) return String(rounded)
  return rounded.toFixed(digits).replace(/0+$/, '').replace(/\.$/, '')
}

export function normalizeRgba(color: Rgba): Rgba {
  return {
    r: Math.max(0, Math.min(255, Math.round(color.r))),
    g: Math.max(0, Math.min(255, Math.round(color.g))),
    b: Math.max(0, Math.min(255, Math.round(color.b))),
    a: Math.max(0, Math.min(1, color.a)),
  }
}

export function rgbaToHex(color: Rgba): string {
  const c = normalizeRgba(color)
  const hex = (value: number) => value.toString(16).padStart(2, '0')
  return `#${hex(c.r)}${hex(c.g)}${hex(c.b)}`
}

export function parseSvgColor(raw: string): Rgba | null | undefined {
  const value = raw.trim().toLowerCase()
  if (value === 'none' || value === 'transparent') return null
  const named = NAMED_COLORS[value]
  const hex = named ?? (value.startsWith('#') ? value : '')
  if (/^#[0-9a-f]{6}$/.test(hex)) {
    return {
      r: parseInt(hex.slice(1, 3), 16),
      g: parseInt(hex.slice(3, 5), 16),
      b: parseInt(hex.slice(5, 7), 16),
      a: 1,
    }
  }
  if (/^#[0-9a-f]{3}$/.test(hex)) {
    return {
      r: parseInt(hex[1] + hex[1], 16),
      g: parseInt(hex[2] + hex[2], 16),
      b: parseInt(hex[3] + hex[3], 16),
      a: 1,
    }
  }
  return undefined
}

function parseFiniteNumber(raw: string, prefix: 'SVGRASTER' | 'SVGOPT', label: string): number {
  const text = raw.trim()
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) {
    fail(prefix, '1003', `${label} must be a finite number`)
  }
  const value = Number(text)
  if (!Number.isFinite(value) || Math.abs(value) > MAX_SVG_COORD) {
    fail(prefix, '1004', `${label} is out of range`)
  }
  return value
}

function parseNonNegative(raw: string, prefix: 'SVGRASTER' | 'SVGOPT', label: string): number {
  const value = parseFiniteNumber(raw, prefix, label)
  if (value < 0) fail(prefix, '1003', `${label} must not be negative`)
  return value
}

function parseUnit(raw: string, prefix: 'SVGRASTER' | 'SVGOPT', label: string): number {
  const value = parseFiniteNumber(raw, prefix, label)
  if (value <= 0) fail(prefix, '1003', `${label} must be positive`)
  return value
}

function parseOpacity(raw: string, prefix: 'SVGRASTER' | 'SVGOPT', label: string): number {
  const value = parseFiniteNumber(raw, prefix, label)
  if (value < 0 || value > 1) fail(prefix, '1003', `${label} must be between 0 and 1`)
  return value
}

function parsePaintAttrs(attrs: Map<string, string>, inherited: SvgPaintStyle, prefix: 'SVGRASTER' | 'SVGOPT'): { paint: SvgPaintStyle; opacity: number } {
  const paint: SvgPaintStyle = { ...inherited }
  let opacity = 1
  for (const [name, value] of attrs) {
    if (!PAINT_ATTRS.includes(name)) continue
    switch (name) {
      case 'fill': {
        const color = parseSvgColor(value)
        if (color === undefined) fail(prefix, '1003', 'fill must be none, transparent, a basic color name or #rgb/#rrggbb')
        paint.fill = color
        break
      }
      case 'fill-rule': {
        const rule = value.trim()
        if (rule !== 'nonzero' && rule !== 'evenodd') fail(prefix, '1003', 'fill-rule must be nonzero or evenodd')
        paint.fillRule = rule
        break
      }
      case 'fill-opacity':
        paint.fillOpacity = parseOpacity(value, prefix, 'fill-opacity')
        break
      case 'stroke': {
        const color = parseSvgColor(value)
        if (color === undefined) fail(prefix, '1003', 'stroke must be none, transparent, a basic color name or #rgb/#rrggbb')
        paint.stroke = color
        break
      }
      case 'stroke-width':
        paint.strokeWidth = parseNonNegative(value, prefix, 'stroke-width')
        break
      case 'stroke-opacity':
        paint.strokeOpacity = parseOpacity(value, prefix, 'stroke-opacity')
        break
      case 'stroke-linecap': {
        const cap = value.trim()
        if (!(SVG_LINE_CAPS as readonly string[]).includes(cap)) fail(prefix, '1003', 'stroke-linecap must be butt, round or square')
        paint.strokeLinecap = cap as SvgLineCap
        break
      }
      case 'stroke-linejoin': {
        const join = value.trim()
        if (!(SVG_LINE_JOINS as readonly string[]).includes(join)) fail(prefix, '1003', 'stroke-linejoin must be miter, round or bevel')
        paint.strokeLinejoin = join as SvgLineJoin
        break
      }
      case 'opacity':
        opacity = parseOpacity(value, prefix, 'opacity')
        break
      default:
        break
    }
  }
  return { paint, opacity }
}

function parseViewBox(raw: string, prefix: 'SVGRASTER' | 'SVGOPT'): SvgViewBox {
  const parts = raw.trim().split(/[\s,]+/)
  if (parts.length !== 4) fail(prefix, '1003', 'viewBox must contain four numbers')
  const values = parts.map((part) => parseFiniteNumber(part, prefix, 'viewBox'))
  if (values[2] <= 0 || values[3] <= 0) fail(prefix, '1003', 'viewBox width and height must be positive')
  return { x: values[0], y: values[1], width: values[2], height: values[3] }
}

interface PathParseState {
  commands: SvgPathCommand[]
  commandsById: number
  coords: number
}

function readPathNumber(text: string, state: { index: number }, prefix: 'SVGRASTER' | 'SVGOPT', pathState: PathParseState | null): number {
  while (state.index < text.length && (isWhitespace(text[state.index]) || text[state.index] === ',')) state.index += 1
  const tail = text.slice(state.index)
  const match = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(tail)
  if (!match) fail(prefix, '1003', 'invalid path number')
  const value = Number(match[0])
  if (!Number.isFinite(value) || Math.abs(value) > MAX_SVG_COORD) fail(prefix, '1004', 'path coordinate out of range')
  state.index += match[0].length
  if (pathState) {
    pathState.coords += 1
    if (pathState.coords > MAX_SVG_PATH_COORDS) fail(prefix, '1004', 'path coordinate limit exceeded')
  }
  return value
}

function readPathFlag(text: string, state: { index: number }, prefix: 'SVGRASTER' | 'SVGOPT', pathState: PathParseState): boolean {
  while (state.index < text.length && (isWhitespace(text[state.index]) || text[state.index] === ',')) state.index += 1
  const char = text[state.index]
  if (char !== '0' && char !== '1') fail(prefix, '1003', 'invalid arc flag')
  state.index += 1
  pathState.coords += 1
  if (pathState.coords > MAX_SVG_PATH_COORDS) fail(prefix, '1004', 'path coordinate limit exceeded')
  return char === '1'
}

function hasPathNumber(text: string, state: { index: number }): boolean {
  let index = state.index
  while (index < text.length && (isWhitespace(text[index]) || text[index] === ',')) index += 1
  if (index >= text.length) return false
  const char = text[index]
  return char === '+' || char === '-' || char === '.' || (char >= '0' && char <= '9')
}

export function parseSvgPathData(raw: string, prefix: 'SVGRASTER' | 'SVGOPT' = 'SVGRASTER'): SvgPathCommand[] {
  const text = raw.trim()
  if (text === '') fail(prefix, '1003', 'path d must not be empty')
  const state = { index: 0 }
  const counts: PathParseState = { commands: [], commandsById: 0, coords: 0 }
  const commands = counts.commands
  let currentX = 0
  let currentY = 0
  let startX = 0
  let startY = 0
  let lastCommand = ''
  let lastCubicX = 0
  let lastCubicY = 0
  let lastQuadX = 0
  let lastQuadY = 0
  const push = (command: SvgPathCommand) => {
    counts.commandsById += 1
    if (counts.commandsById > MAX_SVG_PATH_COMMANDS) fail(prefix, '1004', 'path command limit exceeded')
    commands.push(command)
  }
  let first = true
  while (state.index < text.length) {
    while (state.index < text.length && (isWhitespace(text[state.index]) || text[state.index] === ',')) state.index += 1
    if (state.index >= text.length) break
    const char = text[state.index]
    let cmd = char
    let relative = false
    if (/[A-Za-z]/.test(char)) {
      state.index += 1
      if (!/[MmLlHhVvCcSsQqTtAaZz]/.test(char)) fail(prefix, '1003', `unsupported path command ${char}`)
      relative = char >= 'a' && char <= 'z'
      cmd = char.toUpperCase()
    } else {
      if (first) fail(prefix, '1003', 'path must start with a command')
      const previousUpper = lastCommand.toUpperCase()
      if (previousUpper === 'Z') fail(prefix, '1003', 'path command expected after Z')
      relative = lastCommand !== previousUpper
      cmd = previousUpper === 'M' ? 'L' : previousUpper
    }
    if (cmd === 'Z') {
      push({ cmd: 'Z' })
      currentX = startX
      currentY = startY
      lastCommand = relative ? 'z' : 'Z'
      first = false
      continue
    }
    if (cmd === 'M') {
      const x = readPathNumber(text, state, prefix, counts) + (relative ? currentX : 0)
      const y = readPathNumber(text, state, prefix, counts) + (relative ? currentY : 0)
      push({ cmd: 'M', x, y })
      currentX = x
      currentY = y
      startX = x
      startY = y
      lastCommand = relative ? 'm' : 'M'
      first = false
      // Subsequent coordinate pairs after M are implicit L (or l).
      while (hasPathNumber(text, state)) {
        const lx = readPathNumber(text, state, prefix, counts) + (relative ? currentX : 0)
        const ly = readPathNumber(text, state, prefix, counts) + (relative ? currentY : 0)
        push({ cmd: 'L', x: lx, y: ly })
        currentX = lx
        currentY = ly
        lastCommand = relative ? 'l' : 'L'
      }
      continue
    }
    if (!hasPathNumber(text, state)) fail(prefix, '1003', `path command ${cmd} is missing arguments`)
    switch (cmd) {
      case 'L': {
        const x = readPathNumber(text, state, prefix, counts) + (relative ? currentX : 0)
        const y = readPathNumber(text, state, prefix, counts) + (relative ? currentY : 0)
        push({ cmd: 'L', x, y })
        currentX = x
        currentY = y
        lastCommand = relative ? 'l' : 'L'
        break
      }
      case 'H': {
        const x = readPathNumber(text, state, prefix, counts) + (relative ? currentX : 0)
        push({ cmd: 'L', x, y: currentY })
        currentX = x
        lastCommand = relative ? 'h' : 'H'
        break
      }
      case 'V': {
        const y = readPathNumber(text, state, prefix, counts) + (relative ? currentY : 0)
        push({ cmd: 'L', x: currentX, y })
        currentY = y
        lastCommand = relative ? 'v' : 'V'
        break
      }
      case 'C': {
        const x1 = readPathNumber(text, state, prefix, counts) + (relative ? currentX : 0)
        const y1 = readPathNumber(text, state, prefix, counts) + (relative ? currentY : 0)
        const x2 = readPathNumber(text, state, prefix, counts) + (relative ? currentX : 0)
        const y2 = readPathNumber(text, state, prefix, counts) + (relative ? currentY : 0)
        const x = readPathNumber(text, state, prefix, counts) + (relative ? currentX : 0)
        const y = readPathNumber(text, state, prefix, counts) + (relative ? currentY : 0)
        push({ cmd: 'C', x1, y1, x2, y2, x, y })
        lastCubicX = x2
        lastCubicY = y2
        currentX = x
        currentY = y
        lastCommand = relative ? 'c' : 'C'
        break
      }
      case 'S': {
        const useReflection = lastCommand === 'C' || lastCommand === 'c' || lastCommand === 'S' || lastCommand === 's'
        const x1 = useReflection ? 2 * currentX - lastCubicX : currentX
        const y1 = useReflection ? 2 * currentY - lastCubicY : currentY
        const x2 = readPathNumber(text, state, prefix, counts) + (relative ? currentX : 0)
        const y2 = readPathNumber(text, state, prefix, counts) + (relative ? currentY : 0)
        const x = readPathNumber(text, state, prefix, counts) + (relative ? currentX : 0)
        const y = readPathNumber(text, state, prefix, counts) + (relative ? currentY : 0)
        push({ cmd: 'C', x1, y1, x2, y2, x, y })
        lastCubicX = x2
        lastCubicY = y2
        currentX = x
        currentY = y
        lastCommand = relative ? 's' : 'S'
        break
      }
      case 'Q': {
        const x1 = readPathNumber(text, state, prefix, counts) + (relative ? currentX : 0)
        const y1 = readPathNumber(text, state, prefix, counts) + (relative ? currentY : 0)
        const x = readPathNumber(text, state, prefix, counts) + (relative ? currentX : 0)
        const y = readPathNumber(text, state, prefix, counts) + (relative ? currentY : 0)
        push({ cmd: 'Q', x1, y1, x, y })
        lastQuadX = x1
        lastQuadY = y1
        currentX = x
        currentY = y
        lastCommand = relative ? 'q' : 'Q'
        break
      }
      case 'T': {
        const useReflection = lastCommand === 'Q' || lastCommand === 'q' || lastCommand === 'T' || lastCommand === 't'
        const x1 = useReflection ? 2 * currentX - lastQuadX : currentX
        const y1 = useReflection ? 2 * currentY - lastQuadY : currentY
        const x = readPathNumber(text, state, prefix, counts) + (relative ? currentX : 0)
        const y = readPathNumber(text, state, prefix, counts) + (relative ? currentY : 0)
        push({ cmd: 'Q', x1, y1, x, y })
        lastQuadX = x1
        lastQuadY = y1
        currentX = x
        currentY = y
        lastCommand = relative ? 't' : 'T'
        break
      }
      case 'A': {
        const rx = readPathNumber(text, state, prefix, counts)
        const ry = readPathNumber(text, state, prefix, counts)
        const rotation = readPathNumber(text, state, prefix, counts)
        const largeArc = readPathFlag(text, state, prefix, counts)
        const sweep = readPathFlag(text, state, prefix, counts)
        const x = readPathNumber(text, state, prefix, counts) + (relative ? currentX : 0)
        const y = readPathNumber(text, state, prefix, counts) + (relative ? currentY : 0)
        if (rx < 0 || ry < 0) fail(prefix, '1003', 'arc radii must not be negative')
        push({ cmd: 'A', rx, ry, rotation, largeArc, sweep, x, y })
        currentX = x
        currentY = y
        lastCommand = relative ? 'a' : 'A'
        break
      }
      default:
        fail(prefix, '1003', `unsupported path command ${char}`)
    }
    first = false
  }
  if (!commands.some((command) => command.cmd === 'M')) fail(prefix, '1003', 'path must contain a moveto command')
  return commands
}

function parsePoints(raw: string, prefix: 'SVGRASTER' | 'SVGOPT'): SvgPoint[] {
  const trimmed = raw.trim()
  if (trimmed === '') return []
  const state = { index: 0 }
  const values: number[] = []
  while (state.index < trimmed.length) {
    while (state.index < trimmed.length && (isWhitespace(trimmed[state.index]) || trimmed[state.index] === ',')) state.index += 1
    if (state.index >= trimmed.length) break
    values.push(readPathNumber(trimmed, state, prefix, null))
    if (values.length > MAX_SVG_POLY_POINTS * 2) fail(prefix, '1004', 'points limit exceeded')
  }
  if (values.length % 2 !== 0 || values.length < 4) fail(prefix, '1003', 'points must contain at least two x,y pairs')
  const points: SvgPoint[] = []
  for (let index = 0; index < values.length; index += 2) points.push({ x: values[index], y: values[index + 1] })
  return points
}

interface ParsedTag {
  name: string
  attrs: Map<string, string>
  selfClosing: boolean
  end: number
}

interface RawElement {
  name: string
  attrs: Map<string, string>
  children: RawElement[]
}

class StrictSvgParser {
  private index = 0
  private nodes = 0
  private metadataRemoved = 0
  private commentsRemoved = 0
  private attributeCount = 0
  private readonly prefix: 'SVGRASTER' | 'SVGOPT'

  constructor(private readonly text: string, options: ParseSvgOptions) {
    this.prefix = options.errorPrefix ?? 'SVGRASTER'
    if (typeof text !== 'string' || text.length === 0) fail(this.prefix, '1003', 'SVG input is empty')
    if (text.length > MAX_SVG_BYTES) fail(this.prefix, '1004', 'SVG input byte limit exceeded')
    if (/<!DOCTYPE|<!ENTITY|<![\s\S]*?\[/i.test(text)) fail(this.prefix, '1003', 'DTD and entity declarations are not allowed')
    if (/&(?:[A-Za-z][A-Za-z0-9]*|#\d+|#x[0-9a-fA-F]+);/.test(text)) fail(this.prefix, '1003', 'XML entity references are not allowed')
  }

  private error(code: '1001' | '1002' | '1003' | '1004', message: string): never {
    return fail(this.prefix, code, message)
  }

  private skipWhitespace(): void {
    while (this.index < this.text.length && isWhitespace(this.text[this.index])) this.index += 1
  }

  private parseName(): string {
    const match = /^[A-Za-z][A-Za-z0-9_-]*/.exec(this.text.slice(this.index))
    if (!match) this.error('1003', 'invalid SVG tag or attribute name')
    this.index += match[0].length
    if (this.text[this.index] === ':') this.error('1003', 'namespaced tags or attributes are not supported')
    return match[0]
  }

  private parseTag(): ParsedTag {
    if (this.text[this.index] !== '<') this.error('1003', 'expected SVG tag')
    this.index += 1
    if (this.text[this.index] === '/' || this.text[this.index] === '!' || this.text[this.index] === '?') {
      this.error('1003', 'unsupported markup')
    }
    const name = this.parseName()
    const attrs = new Map<string, string>()
    let selfClosing = false
    for (;;) {
      this.skipWhitespace()
      if (this.index >= this.text.length) this.error('1003', 'unterminated SVG tag')
      const char = this.text[this.index]
      if (char === '>') {
        this.index += 1
        break
      }
      if (char === '/') {
        if (this.text[this.index + 1] !== '>') this.error('1003', 'invalid self-closing tag')
        selfClosing = true
        this.index += 2
        break
      }
      if (attrs.size >= MAX_SVG_ATTRIBUTES) this.error('1004', 'attribute count limit exceeded')
      const attrName = this.parseName()
      if (attrName.startsWith('on')) this.error('1003', 'event handler attributes are not allowed')
      if (/^(href|xlink|style|class|id|transform|filter|mask|clip-path|marker|on)/i.test(attrName)) {
        this.error('1003', `unsupported SVG attribute ${attrName}`)
      }
      if (attrs.has(attrName)) this.error('1003', `duplicate attribute ${attrName}`)
      this.skipWhitespace()
      if (this.text[this.index] !== '=') this.error('1003', `attribute ${attrName} must have a value`)
      this.index += 1
      this.skipWhitespace()
      const quote = this.text[this.index]
      if (quote !== '"' && quote !== "'") this.error('1003', `attribute ${attrName} must be quoted`)
      this.index += 1
      const start = this.index
      while (this.index < this.text.length && this.text[this.index] !== quote) {
        const current = this.text[this.index]
        if (current === '<' || current === '&') this.error('1003', 'invalid character in SVG attribute value')
        this.index += 1
      }
      if (this.index >= this.text.length) this.error('1003', 'unterminated SVG attribute')
      attrs.set(attrName, this.text.slice(start, this.index))
      this.index += 1
    }
    return { name, attrs, selfClosing, end: this.index }
  }

  private skipComment(): void {
    const end = this.text.indexOf('-->', this.index + 4)
    if (end < 0) this.error('1003', 'unterminated comment')
    this.commentsRemoved += 1
    this.index = end + 3
  }

  private parseElement(depth: number): RawElement {
    this.skipWhitespace()
    if (this.text[this.index] !== '<' || this.text[this.index + 1] === '/') this.error('1003', 'expected opening tag')
    const tag = this.parseTag()
    const allowed = tag.name === 'svg' || tag.name === 'g' || tag.name === 'metadata' || tag.name === 'title' || tag.name === 'desc' || tag.name in SHAPE_ATTRS
    if (!allowed) this.error('1003', `unsupported SVG element ${tag.name}`)
    if (tag.name === 'svg' && depth !== 0) this.error('1003', 'nested svg elements are not supported')
    if (depth > MAX_SVG_DEPTH) this.error('1004', 'SVG nesting depth limit exceeded')
    if (tag.name === 'metadata' || tag.name === 'title' || tag.name === 'desc') {
      if (!tag.selfClosing) {
        const close = `</${tag.name}>`
        const end = this.text.indexOf(close, tag.end)
        if (end < 0) this.error('1003', `unterminated ${tag.name} element`)
        this.index = end + close.length
      }
      this.metadataRemoved += 1
      return { name: tag.name, attrs: new Map(), children: [] }
    }
    this.nodes += 1
    this.attributeCount += tag.attrs.size
    if (this.nodes > MAX_SVG_NODES) this.error('1004', 'SVG node limit exceeded')
    const element: RawElement = { name: tag.name, attrs: tag.attrs, children: [] }
    if (tag.selfClosing) return element
    if (tag.name in SHAPE_ATTRS) {
      this.skipWhitespace()
      if (this.text[this.index] !== '<' || this.text[this.index + 1] !== '/') this.error('1003', `${tag.name} must be empty`)
      const close = this.parseCloseTag()
      if (close !== tag.name) this.error('1003', `mismatched closing tag ${close}`)
      return element
    }
    for (;;) {
      this.skipWhitespace()
      if (this.index >= this.text.length) this.error('1003', `unterminated ${tag.name} element`)
      if (this.text.startsWith('<!--', this.index)) {
        this.skipComment()
        continue
      }
      if (this.text[this.index] === '<' && this.text[this.index + 1] === '/') {
        const close = this.parseCloseTag()
        if (close !== tag.name) this.error('1003', `mismatched closing tag ${close}`)
        break
      }
      if (this.text[this.index] !== '<') this.error('1003', 'text content is not supported inside geometry elements')
      const child = this.parseElement(depth + 1)
      if (child.name !== 'metadata' && child.name !== 'title' && child.name !== 'desc') element.children.push(child)
    }
    return element
  }

  private parseCloseTag(): string {
    this.index += 2
    const name = this.parseName()
    this.skipWhitespace()
    if (this.text[this.index] !== '>') this.error('1003', 'invalid closing tag')
    this.index += 1
    return name
  }

  parse(): RawElement {
    this.skipWhitespace()
    if (this.text.startsWith('<?xml', this.index)) {
      const end = this.text.indexOf('?>', this.index + 5)
      if (end < 0) this.error('1003', 'unterminated XML declaration')
      this.index = end + 2
    }
    this.skipWhitespace()
    if (this.text.startsWith('<!--', this.index)) {
      while (this.text.startsWith('<!--', this.index)) {
        this.skipComment()
        this.skipWhitespace()
      }
    }
    if (this.text[this.index] !== '<') this.error('1003', 'expected svg root element')
    const root = this.parseElement(0)
    if (root.name !== 'svg') this.error('1003', 'root element must be svg')
    for (;;) {
      this.skipWhitespace()
      if (this.index >= this.text.length) break
      if (this.text.startsWith('<!--', this.index)) {
        this.skipComment()
        continue
      }
      this.error('1003', 'unexpected content after svg root')
    }
    this.root = root
    return root
  }

  root: RawElement | null = null

  counts(): { commentsRemoved: number; metadataRemoved: number; nodes: number; attributes: number } {
    return { commentsRemoved: this.commentsRemoved, metadataRemoved: this.metadataRemoved, nodes: this.nodes, attributes: this.attributeCount }
  }
}

function validateAttributes(element: RawElement, prefix: 'SVGRASTER' | 'SVGOPT'): void {
  const allowed = new Set<string>(PAINT_ATTRS)
  if (element.name === 'svg') {
    allowed.clear()
    for (const name of ['xmlns', 'width', 'height', 'viewBox', 'opacity']) allowed.add(name)
  } else if (element.name === 'g') {
    for (const name of PAINT_ATTRS) allowed.add(name)
  } else {
    for (const name of SHAPE_ATTRS[element.name] ?? []) allowed.add(name)
    for (const name of PAINT_ATTRS) allowed.add(name)
  }
  for (const name of element.attrs.keys()) {
    if (!allowed.has(name)) fail(prefix, '1003', `unsupported SVG attribute ${name} on ${element.name}`)
  }
  if (element.name === 'svg') {
    const xmlns = element.attrs.get('xmlns')
    if (xmlns !== undefined && xmlns !== SVG_NAMESPACE) fail(prefix, '1003', 'only the SVG namespace is supported')
  }
}

interface BuildState {
  prefix: 'SVGRASTER' | 'SVGOPT'
  nodes: number
  shapes: number
  groups: number
  commands: number
  coords: number
}

function buildShape(element: RawElement, paint: SvgPaintStyle, opacity: number, state: BuildState): SvgShape {
  const { prefix, attrs } = { prefix: state.prefix, attrs: element.attrs }
  let shape: SvgShape
  switch (element.name) {
    case 'path': {
      const d = attrs.get('d')
      if (d === undefined) fail(prefix, '1003', 'path requires d')
      const commands = parseSvgPathData(d, prefix)
      state.commands += commands.length
      if (state.commands > MAX_SVG_PATH_COMMANDS) fail(prefix, '1004', 'path command limit exceeded')
      shape = { type: 'path', paint, opacity, commands }
      break
    }
    case 'rect': {
      const width = parseNonNegative(attrs.get('width') ?? '0', prefix, 'rect width')
      const height = parseNonNegative(attrs.get('height') ?? '0', prefix, 'rect height')
      shape = {
        type: 'rect',
        paint,
        opacity,
        x: parseFiniteNumber(attrs.get('x') ?? '0', prefix, 'rect x'),
        y: parseFiniteNumber(attrs.get('y') ?? '0', prefix, 'rect y'),
        width,
        height,
      }
      break
    }
    case 'circle': {
      shape = {
        type: 'circle',
        paint,
        opacity,
        cx: parseFiniteNumber(attrs.get('cx') ?? '0', prefix, 'circle cx'),
        cy: parseFiniteNumber(attrs.get('cy') ?? '0', prefix, 'circle cy'),
        r: parseNonNegative(attrs.get('r') ?? '0', prefix, 'circle r'),
      }
      break
    }
    case 'ellipse': {
      shape = {
        type: 'ellipse',
        paint,
        opacity,
        cx: parseFiniteNumber(attrs.get('cx') ?? '0', prefix, 'ellipse cx'),
        cy: parseFiniteNumber(attrs.get('cy') ?? '0', prefix, 'ellipse cy'),
        rx: parseNonNegative(attrs.get('rx') ?? '0', prefix, 'ellipse rx'),
        ry: parseNonNegative(attrs.get('ry') ?? '0', prefix, 'ellipse ry'),
      }
      break
    }
    case 'line': {
      shape = {
        type: 'line',
        paint,
        opacity,
        x1: parseFiniteNumber(attrs.get('x1') ?? '0', prefix, 'line x1'),
        y1: parseFiniteNumber(attrs.get('y1') ?? '0', prefix, 'line y1'),
        x2: parseFiniteNumber(attrs.get('x2') ?? '0', prefix, 'line x2'),
        y2: parseFiniteNumber(attrs.get('y2') ?? '0', prefix, 'line y2'),
      }
      break
    }
    case 'polyline':
    case 'polygon': {
      const points = parsePoints(attrs.get('points') ?? '', prefix)
      if (element.name === 'polygon' && points.length < 3) fail(prefix, '1003', 'polygon requires at least three points')
      shape = { type: element.name, paint, opacity, points }
      break
    }
    default:
      fail(prefix, '1003', `unsupported SVG element ${element.name}`)
  }
  state.shapes += 1
  return shape
}

function buildNode(element: RawElement, inherited: SvgPaintStyle, depth: number, state: BuildState): SvgNode {
  validateAttributes(element, state.prefix)
  const { paint, opacity } = parsePaintAttrs(element.attrs, inherited, state.prefix)
  if (element.name === 'g') {
    if (depth > MAX_SVG_DEPTH) fail(state.prefix, '1004', 'SVG nesting depth limit exceeded')
    state.groups += 1
    const children: SvgNode[] = []
    for (const child of element.children) {
      if (child.name === 'metadata' || child.name === 'title' || child.name === 'desc') continue
      children.push(buildNode(child, paint, depth + 1, state))
    }
    return { type: 'g', opacity, children }
  }
  return buildShape(element, paint, opacity, state)
}

export function parseStaticSvg(text: string, options: ParseSvgOptions = {}): SvgDocument {
  const prefix = options.errorPrefix ?? 'SVGRASTER'
  const parser = new StrictSvgParser(text, options)
  const raw = parser.parse()
  validateAttributes(raw, prefix)
  // Root opacity is parsed separately from inherited paint.
  const rootOpacityRaw = raw.attrs.get('opacity')
  const rootOpacity = rootOpacityRaw === undefined ? 1 : parseOpacity(rootOpacityRaw, prefix, 'opacity')
  const rootPaint = { ...DEFAULT_SVG_PAINT }
  const viewBoxRaw = raw.attrs.get('viewBox')
  const widthRaw = raw.attrs.get('width')
  const heightRaw = raw.attrs.get('height')
  let viewBox: SvgViewBox
  let width: number
  let height: number
  if (viewBoxRaw !== undefined) {
    viewBox = parseViewBox(viewBoxRaw, prefix)
    width = widthRaw === undefined ? viewBox.width : parseUnit(widthRaw, prefix, 'svg width')
    height = heightRaw === undefined ? viewBox.height : parseUnit(heightRaw, prefix, 'svg height')
  } else {
    if (widthRaw === undefined || heightRaw === undefined) {
      fail(prefix, '1003', 'svg requires viewBox or both width and height')
    }
    width = parseUnit(widthRaw, prefix, 'svg width')
    height = parseUnit(heightRaw, prefix, 'svg height')
    viewBox = { x: 0, y: 0, width, height }
  }
  const counts = parser.counts()
  const state: BuildState = { prefix, nodes: counts.nodes, shapes: 0, groups: 0, commands: 0, coords: 0 }
  const children: SvgNode[] = []
  for (const child of raw.children) {
    if (child.name === 'metadata' || child.name === 'title' || child.name === 'desc') continue
    children.push(buildNode(child, rootPaint, 1, state))
  }
  return {
    width,
    height,
    viewBox,
    opacity: rootOpacity,
    children,
    stats: {
      sourceBytes: text.length,
      commentsRemoved: counts.commentsRemoved,
      metadataRemoved: counts.metadataRemoved,
      nodes: state.nodes,
      shapes: state.shapes,
      groups: state.groups,
      commands: state.commands,
      coords: state.coords,
      attributes: counts.attributes,
    },
  }
}

function escapeAttr(value: string): string {
  return value
}

function serializePaintAttrs(paint: SvgPaintStyle, opacity: number, precision: number): string {
  const parts: string[] = []
  const num = (value: number) => formatSvgNumber(value, precision)
  if (paint.fill === null) parts.push('fill="none"')
  else if (!(paint.fill.r === 0 && paint.fill.g === 0 && paint.fill.b === 0 && paint.fill.a === 1)) parts.push(`fill="${rgbaToHex(paint.fill)}"`)
  if (paint.fillRule !== 'nonzero') parts.push(`fill-rule="${paint.fillRule}"`)
  if (paint.fillOpacity !== 1) parts.push(`fill-opacity="${num(paint.fillOpacity)}"`)
  if (paint.stroke !== null) {
    parts.push(`stroke="${rgbaToHex(paint.stroke)}"`)
    if (paint.strokeWidth !== 1) parts.push(`stroke-width="${num(paint.strokeWidth)}"`)
    if (paint.strokeOpacity !== 1) parts.push(`stroke-opacity="${num(paint.strokeOpacity)}"`)
    if (paint.strokeLinecap !== 'butt') parts.push(`stroke-linecap="${paint.strokeLinecap}"`)
    if (paint.strokeLinejoin !== 'miter') parts.push(`stroke-linejoin="${paint.strokeLinejoin}"`)
  }
  if (opacity !== 1) parts.push(`opacity="${num(opacity)}"`)
  return parts.join(' ')
}

function serializePathCommands(commands: SvgPathCommand[], precision: number): string {
  const num = (value: number) => formatSvgNumber(value, precision)
  const parts: string[] = []
  for (const command of commands) {
    switch (command.cmd) {
      case 'M':
      case 'L':
        parts.push(`${command.cmd}${num(command.x)} ${num(command.y)}`)
        break
      case 'C':
        parts.push(`C${num(command.x1)} ${num(command.y1)} ${num(command.x2)} ${num(command.y2)} ${num(command.x)} ${num(command.y)}`)
        break
      case 'Q':
        parts.push(`Q${num(command.x1)} ${num(command.y1)} ${num(command.x)} ${num(command.y)}`)
        break
      case 'A':
        parts.push(`A${num(command.rx)} ${num(command.ry)} ${num(command.rotation)} ${command.largeArc ? 1 : 0} ${command.sweep ? 1 : 0} ${num(command.x)} ${num(command.y)}`)
        break
      case 'Z':
        parts.push('Z')
        break
    }
  }
  return parts.join(' ')
}

function serializeShape(shape: SvgShape, precision: number): string {
  const num = (value: number) => formatSvgNumber(value, precision)
  const style = serializePaintAttrs(shape.paint, shape.opacity, precision)
  const stylePart = style ? ` ${style}` : ''
  switch (shape.type) {
    case 'path':
      return `<path${stylePart} d="${serializePathCommands(shape.commands, precision)}"/>`
    case 'rect':
      return `<rect${stylePart} x="${num(shape.x)}" y="${num(shape.y)}" width="${num(shape.width)}" height="${num(shape.height)}"/>`
    case 'circle':
      return `<circle${stylePart} cx="${num(shape.cx)}" cy="${num(shape.cy)}" r="${num(shape.r)}"/>`
    case 'ellipse':
      return `<ellipse${stylePart} cx="${num(shape.cx)}" cy="${num(shape.cy)}" rx="${num(shape.rx)}" ry="${num(shape.ry)}"/>`
    case 'line':
      return `<line${stylePart} x1="${num(shape.x1)}" y1="${num(shape.y1)}" x2="${num(shape.x2)}" y2="${num(shape.y2)}"/>`
    case 'polyline':
    case 'polygon': {
      const points = shape.points.map((point) => `${num(point.x)},${num(point.y)}`).join(' ')
      return `<${shape.type}${stylePart} points="${escapeAttr(points)}"/>`
    }
  }
}

function serializeNode(node: SvgNode, precision: number, out: string[]): void {
  if (node.type === 'g') {
    if (node.children.length === 0) return
    const opacity = node.opacity === 1 ? '' : ` opacity="${formatSvgNumber(node.opacity, precision)}"`
    out.push(`<g${opacity}>`)
    for (const child of node.children) serializeNode(child, precision, out)
    out.push('</g>')
    return
  }
  out.push(serializeShape(node, precision))
}

export interface SerializeSvgOptions {
  precision?: number
  xmlDeclaration?: boolean
  pretty?: boolean
}

export function serializeStaticSvg(doc: SvgDocument, options: SerializeSvgOptions = {}): string {
  const precision = Math.max(0, Math.min(6, Math.trunc(options.precision ?? 3)))
  const num = (value: number) => formatSvgNumber(value, precision)
  const parts: string[] = []
  if (options.xmlDeclaration) parts.push('<?xml version="1.0" encoding="UTF-8"?>')
  const rootOpacity = doc.opacity === 1 ? '' : ` opacity="${num(doc.opacity)}"`
  parts.push(
    `<svg xmlns="${SVG_NAMESPACE}" width="${num(doc.width)}" height="${num(doc.height)}" viewBox="${num(doc.viewBox.x)} ${num(doc.viewBox.y)} ${num(doc.viewBox.width)} ${num(doc.viewBox.height)}"${rootOpacity}>`,
  )
  const body: string[] = []
  for (const child of doc.children) serializeNode(child, precision, body)
  if (options.pretty) {
    for (const line of body) parts.push(line)
    parts.push('</svg>')
    return parts.join('\n') + '\n'
  }
  return `${parts.join('')}${body.join('')}</svg>`
}

export function countSvgDocument(doc: SvgDocument): { nodes: number; shapes: number; groups: number } {
  let shapes = 0
  let groups = 0
  const walk = (nodes: SvgNode[]): number => {
    let total = 0
    for (const node of nodes) {
      total += 1
      if (node.type === 'g') {
        groups += 1
        total += walk(node.children)
      } else {
        shapes += 1
      }
    }
    return total
  }
  const nodes = walk(doc.children)
  return { nodes, shapes, groups }
}
