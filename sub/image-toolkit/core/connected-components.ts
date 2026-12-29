import { ToolkitError as E } from './errors'
import type { ConfigWarning } from './exif'
import { normalizeThresholdConfig } from './threshold'

export const MAX_CC_EDGE = 8192
export const MAX_CC_PIXELS = 4_000_000
export const MAX_CC_LABELS = 50_000
export const DEFAULT_CONNECTED_COMPONENTS_CONFIG = { threshold: 128 }
export const CONNECTED_COMPONENTS_SEMANTICS =
  '4-connectivity; alpha>0 && round(Rec709)>=threshold; alpha=0 bg; semi-transparent full; row-major IDs; transparent bg + opaque pseudo-color; JSON stats'

export interface ConnectedComponentsConfig {
  threshold: number
}

export interface ConnectedComponentStat {
  id: number
  pixels: number
  left: number
  top: number
  width: number
  height: number
}

export interface ConnectedComponentsOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface ConnectedComponentsResult {
  data: Uint8ClampedArray
  width: number
  height: number
  threshold: number
  totalComponents: number
  foregroundPixels: number
  components: ConnectedComponentStat[]
}

export function normalizeConnectedComponentsConfig(
  input: unknown,
  base: ConnectedComponentsConfig = DEFAULT_CONNECTED_COMPONENTS_CONFIG,
): { config: ConnectedComponentsConfig; warnings: ConfigWarning[] } {
  const normalized = normalizeThresholdConfig(input, { mode: 'manual', threshold: base.threshold })
  return { config: { threshold: normalized.config.threshold }, warnings: normalized.warnings }
}

/**
 * True 4-connected foreground labeling. Foreground is alpha>0 and rounded Rec.709
 * luma >= threshold; alpha=0 pixels are background regardless of hidden RGB, while
 * semi-transparent pixels participate fully by their unweighted RGB luma. Final IDs
 * 1..K are stable row-major first-pixel order. Label PNG: transparent background,
 * opaque unique pseudo-color RGB = (id * 0x9E3779B1) mod 2^24. All caps fail loudly.
 */
export async function connectedComponentsPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  rawConfig: unknown = DEFAULT_CONNECTED_COMPONENTS_CONFIG,
  options: ConnectedComponentsOptions = {},
): Promise<ConnectedComponentsResult> {
  if (width % 1 || height % 1 || width < 1 || height < 1) throw new E('CC-1001', 'invalid')
  const total = width * height
  if (width > MAX_CC_EDGE || height > MAX_CC_EDGE || total > MAX_CC_PIXELS) throw new E('CC-1004', 'limit')
  if (data.length < total * 4) throw new E('CC-1001', 'invalid')
  const threshold = normalizeConnectedComponentsConfig(rawConfig).config.threshold
  const labels = new Uint32Array(total)
  const parent = new Uint32Array(MAX_CC_LABELS + 1)
  const out = new Uint8ClampedArray(total * 4)
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('CC-9001', 'cancelled')
  }
  const find = (v: number): number => {
    while (parent[v] !== v) {
      parent[v] = parent[parent[v]]
      v = parent[v]
    }
    return v
  }
  const union = (a: number, b: number): number => {
    const ra = find(a)
    const rb = find(b)
    if (ra === rb) return ra
    if (ra < rb) {
      parent[rb] = ra
      return ra
    }
    parent[ra] = rb
    return rb
  }
  const span = width * 16
  let nextLabel = 0
  let foregroundPixels = 0
  check()
  for (let i = 0; i < total; i += 1) {
    if (i && i % span === 0) {
      check()
      await yieldEvery()
    }
    const at = i * 4
    if (data[at + 3] === 0) continue
    const luma = Math.round(0.2126 * data[at] + 0.7152 * data[at + 1] + 0.0722 * data[at + 2])
    if (luma < threshold) continue
    foregroundPixels += 1
    const x = i % width
    const left = x ? labels[i - 1] : 0
    const up = i >= width ? labels[i - width] : 0
    let label = 0
    if (left && up) label = union(left, up)
    else if (left || up) label = left || up
    else {
      nextLabel += 1
      if (nextLabel > MAX_CC_LABELS) throw new E('CC-1004', 'limit')
      parent[nextLabel] = nextLabel
      label = nextLabel
    }
    labels[i] = label
  }
  check()
  const rootToFinal = new Uint32Array(nextLabel + 1)
  let count = 0
  for (let l = 1; l <= nextLabel; l += 1) {
    if (find(l) === l) rootToFinal[l] = ++count
  }
  const components: ConnectedComponentStat[] = Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    pixels: 0,
    left: width,
    top: height,
    width: 0,
    height: 0,
  }))
  for (let i = 0; i < total; i += 1) {
    if (i && i % span === 0) {
      check()
      await yieldEvery()
    }
    const label = labels[i]
    if (!label) continue
    const id = rootToFinal[find(label)]
    const x = i % width
    const y = (i - x) / width
    const item = components[id - 1]
    item.pixels += 1
    if (x < item.left) item.left = x
    if (y < item.top) item.top = y
    if (x >= item.width) item.width = x + 1
    if (y >= item.height) item.height = y + 1
    const at = i * 4
    const color = (id * 0x3779b1) % 0x1000000
    out[at] = color >> 16
    out[at + 1] = (color >> 8) & 255
    out[at + 2] = color & 255
    out[at + 3] = 255
  }
  check()
  for (const item of components) {
    item.width -= item.left
    item.height -= item.top
  }
  return {
    data: out,
    width,
    height,
    threshold,
    totalComponents: count,
    foregroundPixels,
    components,
  }
}
