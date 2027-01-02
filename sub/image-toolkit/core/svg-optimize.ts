import { ToolkitError, type ToolkitErrorCode } from './errors'
import type { ConfigWarning } from './exif'
import { parseStaticSvg, serializeStaticSvg, type SvgDocument, type SvgNode, type SvgShape } from './svg-static'
import { renderSvgDocumentToRgba } from './svg-rasterize'

export const MIN_SVG_OPT_PRECISION = 0
export const MAX_SVG_OPT_PRECISION = 4
export const MAX_SVG_OPT_INPUT_BYTES = 2 * 1024 * 1024
export const MAX_SVG_OPT_OUTPUT_BYTES = 4 * 1024 * 1024
export const SVG_OPTIMIZE_SEMANTICS =
  'independent strict static SVG subset structural optimizer (no DOMParser/DOM insertion/innerHTML/third-party library): parses the validated static geometry subset, drops metadata/title/desc and comments, removes redundant default paint attributes and no-op shapes, flattens opacity-1 groups and empty groups, canonicalizes path commands to absolute M/L/C/Q/A/Z, rounds numbers to configurable decimal precision and emits compact ASCII-only whitelist XML; verifies byte-identical idempotence by re-parsing its own output and verifies render equivalence by rasterizing the original and optimized SVGs through the shared strict rasterizer with bounded channel tolerance; rejects scripts/events/external links/CSS/images/animation/DTD/entities/unknown namespaces/unsupported elements; limits 2 MiB input / 4 MiB output / 5000 nodes / 100,000 path commands / 500,000 path coordinates'

export interface SvgOptimizeConfig {
  precision: number
}

export const DEFAULT_SVG_OPTIMIZE_CONFIG: SvgOptimizeConfig = {
  precision: 3,
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

export function normalizeSvgOptimizeConfig(
  input: unknown,
  base: SvgOptimizeConfig = DEFAULT_SVG_OPTIMIZE_CONFIG,
): { config: SvgOptimizeConfig; warnings: ConfigWarning[] } {
  const warnings: ConfigWarning[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  if (patch.precision !== undefined) {
    const value = toNumber(patch.precision)
    if (Number.isInteger(value) && value >= MIN_SVG_OPT_PRECISION && value <= MAX_SVG_OPT_PRECISION) config.precision = value
    else warnings.push({ field: 'precision', reason: `expected-integer-${MIN_SVG_OPT_PRECISION}-${MAX_SVG_OPT_PRECISION}` })
  }
  return { config, warnings }
}

export function parseSvgOptimizeConfig(input: unknown): SvgOptimizeConfig {
  if (input == null) return { ...DEFAULT_SVG_OPTIMIZE_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new ToolkitError('SVGOPT-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: SvgOptimizeConfig = { ...DEFAULT_SVG_OPTIMIZE_CONFIG }
  if (patch.precision !== undefined) {
    const value = toNumber(patch.precision)
    if (!Number.isInteger(value) || value < MIN_SVG_OPT_PRECISION || value > MAX_SVG_OPT_PRECISION) {
      throw new ToolkitError('SVGOPT-1001', `precision must be an integer ${MIN_SVG_OPT_PRECISION}..${MAX_SVG_OPT_PRECISION}`)
    }
    config.precision = value
  }
  return config
}

export interface SvgOptimizeReport {
  inputBytes: number
  outputBytes: number
  savedBytes: number
  reductionPercent: number
  precision: number
  nodesBefore: number
  nodesAfter: number
  shapes: number
  groupsRemoved: number
  attributesRemoved: number
  commentsRemoved: number
  metadataRemoved: number
  pathCommands: number
  idempotent: boolean
  renderEquivalent: boolean
  maxChannelDiff: number
  width: number
  height: number
  semantics: string
}

export interface SvgOptimizeResult {
  svg: string
  report: SvgOptimizeReport
}

function isNoopShape(shape: SvgShape): boolean {
  if (shape.opacity <= 0) return true
  if (shape.paint.fill === null && shape.paint.stroke === null) return true
  switch (shape.type) {
    case 'rect':
      return shape.width <= 0 || shape.height <= 0
    case 'circle':
      return shape.r <= 0
    case 'ellipse':
      return shape.rx <= 0 || shape.ry <= 0
    case 'polygon':
      return shape.points.length < 3
    case 'polyline':
      return shape.points.length < 2
    case 'line':
      return shape.paint.stroke === null || (shape.x1 === shape.x2 && shape.y1 === shape.y2 && shape.paint.strokeLinecap === 'butt')
    default:
      return false
  }
}

function optimizeShape(shape: SvgShape): SvgShape | null {
  if (isNoopShape(shape)) return null
  return { ...shape, paint: { ...shape.paint } }
}

function optimizeNodes(nodes: SvgNode[]): SvgNode[] {
  const out: SvgNode[] = []
  for (const node of nodes) {
    if (node.type === 'g') {
      if (node.opacity <= 0) continue
      const children = optimizeNodes(node.children)
      if (children.length === 0) continue
      if (node.opacity === 1) out.push(...children)
      else out.push({ type: 'g', opacity: node.opacity, children })
    } else {
      const shape = optimizeShape(node)
      if (shape) out.push(shape)
    }
  }
  return out
}

function optimizeDocument(doc: SvgDocument): SvgDocument {
  return { ...doc, children: optimizeNodes(doc.children) }
}

function countAttributes(svg: string): number {
  return (svg.match(/\s[a-zA-Z][a-zA-Z0-9-]*="/g) ?? []).length
}

function countPathCommands(nodes: SvgNode[]): number {
  let total = 0
  for (const node of nodes) {
    if (node.type === 'g') total += countPathCommands(node.children)
    else if (node.type === 'path') total += node.commands.length
  }
  return total
}

function countShapes(nodes: SvgNode[]): number {
  let total = 0
  for (const node of nodes) {
    if (node.type === 'g') total += countShapes(node.children)
    else total += 1
  }
  return total
}

function countNodes(nodes: SvgNode[]): number {
  let total = 0
  for (const node of nodes) {
    total += 1
    if (node.type === 'g') total += countNodes(node.children)
  }
  return total
}

function utf8Bytes(text: string): number {
  return new TextEncoder().encode(text).length
}

function renderCompare(original: SvgDocument, optimized: SvgDocument, precision: number): { maxDiff: number; equivalent: boolean } {
  const maxSide = Math.max(original.viewBox.width, original.viewBox.height)
  const safeWidth = Math.max(1, Math.floor(0.2 * maxSide * 10 ** precision))
  const desired = Math.max(1, Math.round((128 * original.viewBox.width) / maxSide))
  const width = Math.max(1, Math.min(128, desired, safeWidth))
  const a = renderSvgDocumentToRgba(original, { outputWidth: width, background: 'transparent' })
  const b = renderSvgDocumentToRgba(optimized, { outputWidth: width, background: 'transparent' })
  if (a.width !== b.width || a.height !== b.height) return { maxDiff: 255, equivalent: false }
  let maxDiff = 0
  for (let index = 0; index < a.data.length; index += 1) {
    const diff = Math.abs(a.data[index] - b.data[index])
    if (diff > maxDiff) maxDiff = diff
    if (maxDiff >= 255) break
  }
  return { maxDiff, equivalent: maxDiff <= 96 }
}

function optimizeInternal(svgText: string, config: SvgOptimizeConfig, verifyRender: boolean): SvgOptimizeResult {
  const inputBytes = utf8Bytes(svgText)
  if (inputBytes > MAX_SVG_OPT_INPUT_BYTES) throw new ToolkitError('SVGOPT-1004', 'SVG input byte limit exceeded')
  const originalDoc = parseStaticSvg(svgText, { errorPrefix: 'SVGOPT' })
  const originalNodes = countNodes(originalDoc.children)
  const beforeGroups = originalDoc.stats.groups
  const optimizedDoc = optimizeDocument(originalDoc)
  const output = serializeStaticSvg(optimizedDoc, { precision: config.precision })
  const outputBytes = utf8Bytes(output)
  if (outputBytes > MAX_SVG_OPT_OUTPUT_BYTES) throw new ToolkitError('SVGOPT-1004', 'SVG output byte limit exceeded')
  const reparsed = parseStaticSvg(output, { errorPrefix: 'SVGOPT' })
  const secondPass = serializeStaticSvg(optimizeDocument(reparsed), { precision: config.precision })
  const idempotent = secondPass === output
  if (!idempotent) throw new ToolkitError('SVGOPT-1002', 'optimizer output is not idempotent')
  let maxChannelDiff = 0
  let renderEquivalent = true
  if (verifyRender) {
    const compare = renderCompare(originalDoc, reparsed, config.precision)
    maxChannelDiff = compare.maxDiff
    renderEquivalent = compare.equivalent
    if (!renderEquivalent) throw new ToolkitError('SVGOPT-1002', `optimized render diverges (max channel diff ${maxChannelDiff})`)
  }
  const nodesAfter = countNodes(reparsed.children)
  const groupsAfter = reparsed.stats.groups
  const savedBytes = inputBytes - outputBytes
  const report: SvgOptimizeReport = {
    inputBytes,
    outputBytes,
    savedBytes,
    reductionPercent: inputBytes === 0 ? 0 : Number(((savedBytes / inputBytes) * 100).toFixed(2)),
    precision: config.precision,
    nodesBefore: originalNodes,
    nodesAfter,
    shapes: countShapes(reparsed.children),
    groupsRemoved: Math.max(0, beforeGroups - groupsAfter),
    attributesRemoved: Math.max(0, originalDoc.stats.attributes - countAttributes(output)),
    commentsRemoved: originalDoc.stats.commentsRemoved,
    metadataRemoved: originalDoc.stats.metadataRemoved,
    pathCommands: countPathCommands(reparsed.children),
    idempotent,
    renderEquivalent,
    maxChannelDiff,
    width: reparsed.width,
    height: reparsed.height,
    semantics: SVG_OPTIMIZE_SEMANTICS,
  }
  return { svg: output, report }
}

export function optimizeSvg(svgText: string, rawConfig: unknown): SvgOptimizeResult {
  const config = parseSvgOptimizeConfig(rawConfig)
  try {
    return optimizeInternal(svgText, config, true)
  } catch (error) {
    if (error instanceof ToolkitError) {
      const suffix = error.code.slice(error.code.lastIndexOf('-') + 1)
      throw new ToolkitError(`SVGOPT-${suffix}` as ToolkitErrorCode, error.message)
    }
    throw error
  }
}
