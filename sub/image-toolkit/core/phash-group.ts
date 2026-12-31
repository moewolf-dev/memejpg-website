import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export const MAX_PHASH_FILES = 20
export const MAX_PHASH_FILE_BYTES = 64 * 1024 * 1024
export const MAX_PHASH_TOTAL_BYTES = 300 * 1024 * 1024
export const MAX_PHASH_EDGE = 4096
export const MAX_PHASH_PIXELS = 4_000_000
export const MAX_PHASH_TOTAL_PIXELS = 40_000_000
export const MAX_PHASH_OPERATIONS = 800_000_000
export const PHASH_OPERATION_FACTOR = 16
export const PHASH_BITS_OPTIONS = [4, 8, 12, 16] as const
export type PhashBits = (typeof PHASH_BITS_OPTIONS)[number]
export const DEFAULT_PHASH_CONFIG: PhashConfig = { bits: 8, threshold: 8 }

export const PHASH_SEMANTICS =
  'flatten over opaque white (alpha=0 ignores hidden RGB); gray=0.2126R+0.7152G+0.0722B (float); non-overlapping floor-boundary blocks bx,by in row-major; bit=1 when block mean >= median of all block means (even median is average of two middle values); lowercase hex hash of bits^2 bits; grouping is single-linkage connected components of Hamming distance <= threshold (order stable by first selection index)'

export const PHASH_NOTICE =
  'Perceptual block-mean hash grouping is approximate, not byte equality. Resizing, cropping, compression, color edits or flat/uniform patterns can change bits or cause false positives (collisions); single-linkage chaining can group A with C through B even when A and C exceed the threshold. Files are never modified or deleted.'

export interface PhashConfig {
  bits: PhashBits
  threshold: number
}

export interface PhashOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface PhashFileInput {
  id: string
  index: number
  name: string
  bytes: number
  width: number
  height: number
  hash: string
}

export interface PhashFileRecord extends PhashFileInput {
  bits: PhashBits
  role: 'unique' | 'member'
  groupId: string | null
  nearestIndex: number | null
  nearestDistance: number | null
}

export interface PhashGroupMember {
  id: string
  index: number
  name: string
  bytes: number
  width: number
  height: number
  hash: string
}

export interface PhashEdge {
  a: number
  b: number
  distance: number
}

export interface PhashChainExample {
  path: number[]
  edgeDistances: number[]
  endpointDistance: number
}

export interface PhashGroup {
  groupId: string
  size: number
  members: PhashGroupMember[]
  edges: PhashEdge[]
  diameter: number
  isChain: boolean
  chainExample: PhashChainExample | null
}

export interface PhashPair {
  a: number
  b: number
  distance: number
  withinThreshold: boolean
}

export interface PhashGroupReport {
  tool: 'phash-group'
  version: '1.0'
  algorithm: 'block-mean-hash'
  distance: 'hamming'
  bits: PhashBits
  hashBits: number
  threshold: number
  notice: string
  semantics: string
  files: PhashFileRecord[]
  groups: PhashGroup[]
  pairs: PhashPair[]
  summary: {
    totalFiles: number
    groups: number
    groupedFiles: number
    uniqueFiles: number
    pairCount: number
    bits: PhashBits
    hashBits: number
    threshold: number
  }
}

function toNumber(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw)
  return Number.NaN
}

function isBits(value: number): value is PhashBits {
  return (PHASH_BITS_OPTIONS as readonly number[]).includes(value)
}

function isThreshold(value: number, bits: PhashBits): boolean {
  return Number.isInteger(value) && value >= 0 && value <= bits * bits
}

export function normalizePhashConfig(
  input: unknown,
  base: PhashConfig = DEFAULT_PHASH_CONFIG,
): { config: PhashConfig; warnings: W[] } {
  const warnings: W[] = []
  const baseBitsValue = toNumber(base.bits)
  const baseBits: PhashBits = isBits(baseBitsValue) ? baseBitsValue : DEFAULT_PHASH_CONFIG.bits
  const baseThresholdValue = toNumber(base.threshold)
  const baseThreshold = Number.isInteger(baseThresholdValue) && baseThresholdValue >= 0 && baseThresholdValue <= baseBits * baseBits
    ? baseThresholdValue
    : Math.min(DEFAULT_PHASH_CONFIG.threshold, baseBits * baseBits)
  const config: PhashConfig = { bits: baseBits, threshold: baseThreshold }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const patch = input as Record<string, unknown>
  let bits = config.bits
  if (patch.bits !== undefined) {
    const value = toNumber(patch.bits)
    if (isBits(value)) bits = value
    else warnings.push({ field: 'bits', reason: 'expected-4-8-12-or-16' })
  }
  config.bits = bits
  if (patch.threshold !== undefined) {
    const value = toNumber(patch.threshold)
    if (isThreshold(value, bits)) config.threshold = value
    else warnings.push({ field: 'threshold', reason: `expected-integer-0-${bits * bits}` })
  }
  if (config.threshold > bits * bits) {
    warnings.push({ field: 'threshold', reason: `clamped-to-${bits * bits}` })
    config.threshold = bits * bits
  }
  return { config, warnings }
}

export function parsePhashConfig(input: unknown): PhashConfig {
  if (input == null) return { ...DEFAULT_PHASH_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('PHASH-1001', 'config must be an object')
  const patch = input as Record<string, unknown>
  const config: PhashConfig = { ...DEFAULT_PHASH_CONFIG }
  if (patch.bits !== undefined) {
    const value = toNumber(patch.bits)
    if (!isBits(value)) throw new E('PHASH-1001', 'bits must be one of 4, 8, 12 or 16')
    config.bits = value
  }
  if (patch.threshold !== undefined) {
    const value = toNumber(patch.threshold)
    if (!isThreshold(value, config.bits)) throw new E('PHASH-1001', `threshold must be an integer 0..${config.bits * config.bits}`)
    config.threshold = value
  }
  return config
}

/**
 * Block-mean perceptual hash over a grid of `bits` x `bits` blocks.
 * Pixels are flattened over opaque white (alpha=0 never reads hidden RGB).
 */
export async function blockMeanHash(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  bits: PhashBits = 8,
  options: PhashOptions = {},
): Promise<{ hash: string; bits: PhashBits; width: number; height: number; operations: number }> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new E('PHASH-1001', 'invalid dimensions')
  if (!isBits(bits)) throw new E('PHASH-1001', 'bits must be one of 4, 8, 12 or 16')
  if (width > MAX_PHASH_EDGE || height > MAX_PHASH_EDGE || width * height > MAX_PHASH_PIXELS) throw new E('PHASH-1004', 'pixel limit exceeded')
  if (data.length < width * height * 4) throw new E('PHASH-1001', 'invalid pixel buffer')
  const totalPixels = width * height
  const operations = totalPixels * PHASH_OPERATION_FACTOR
  if (!Number.isFinite(operations) || operations > MAX_PHASH_OPERATIONS) throw new E('PHASH-1004', 'operation limit exceeded')
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('PHASH-9001', 'cancelled')
  }
  const yieldPoint = async () => {
    check()
    await yieldEvery()
    check()
  }
  const gray = new Float32Array(totalPixels)
  await yieldPoint()
  for (let y = 0; y < height; y += 1) {
    if (y > 0 && y % 64 === 0) await yieldPoint()
    for (let x = 0; x < width; x += 1) {
      const at = (y * width + x) * 4
      const alpha = data[at + 3]
      let r: number
      let g: number
      let b: number
      if (alpha === 255) {
        r = data[at]
        g = data[at + 1]
        b = data[at + 2]
      } else {
        const inv = 255 - alpha
        r = (data[at] * alpha + 255 * inv) / 255
        g = (data[at + 1] * alpha + 255 * inv) / 255
        b = (data[at + 2] * alpha + 255 * inv) / 255
      }
      gray[y * width + x] = 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
  }
  check()
  const n = bits
  const means = new Float64Array(n * n)
  for (let by = 0; by < n; by += 1) {
    if (by > 0 && by % 4 === 0) await yieldPoint()
    const y0 = Math.floor((by * height) / n)
    const y1 = Math.min(height, Math.max(y0 + 1, Math.floor(((by + 1) * height) / n)))
    for (let bx = 0; bx < n; bx += 1) {
      const x0 = Math.floor((bx * width) / n)
      const x1 = Math.min(width, Math.max(x0 + 1, Math.floor(((bx + 1) * width) / n)))
      let sum = 0
      let count = 0
      for (let y = y0; y < y1; y += 1) {
        const row = y * width
        for (let x = x0; x < x1; x += 1) {
          sum += gray[row + x]
          count += 1
        }
      }
      means[by * n + bx] = count > 0 ? sum / count : 0
    }
  }
  const sorted = Array.from(means).sort((a, b) => a - b)
  const mid = sorted.length >> 1
  const median = sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
  let hash = ''
  for (let i = 0; i < means.length; i += 4) {
    let nibble = 0
    for (let j = 0; j < 4; j += 1) {
      const bit = i + j < means.length && means[i + j] >= median ? 1 : 0
      nibble = (nibble << 1) | bit
    }
    hash += nibble.toString(16)
  }
  check()
  return { hash, bits, width, height, operations }
}

const NIBBLE_POPCOUNT = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4]

/** Hamming distance between two lowercase/uppercase hex perceptual hashes of equal length. */
export function hammingDistanceHex(a: string, b: string): number {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length === 0 || a.length !== b.length || !/^[0-9a-fA-F]+$/.test(a) || !/^[0-9a-fA-F]+$/.test(b)) {
    throw new E('PHASH-1001', 'hashes must be equal-length non-empty hex strings')
  }
  let distance = 0
  for (let i = 0; i < a.length; i += 1) {
    const diff = parseInt(a[i], 16) ^ parseInt(b[i], 16)
    distance += NIBBLE_POPCOUNT[diff]
  }
  return distance
}

function pairKey(a: number, b: number): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`
}

interface GraphEdge extends PhashEdge {
  a: number
  b: number
}

function findChainExample(
  memberIndexes: number[],
  edges: GraphEdge[],
  threshold: number,
  diameter: number,
  distanceTable: Map<string, number>,
): PhashChainExample | null {
  if (diameter <= threshold) return null
  const adjacency = new Map<number, Array<{ to: number; distance: number }>>()
  for (const index of memberIndexes) adjacency.set(index, [])
  for (const edge of edges) {
    adjacency.get(edge.a)?.push({ to: edge.b, distance: edge.distance })
    adjacency.get(edge.b)?.push({ to: edge.a, distance: edge.distance })
  }
  let best: PhashChainExample | null = null
  for (const start of memberIndexes) {
    const prev = new Map<number, { from: number; distance: number } | null>()
    prev.set(start, null)
    const queue = [start]
    for (let head = 0; head < queue.length; head += 1) {
      const current = queue[head]
      for (const next of adjacency.get(current) ?? []) {
        if (prev.has(next.to)) continue
        prev.set(next.to, { from: current, distance: next.distance })
        queue.push(next.to)
      }
    }
    for (const end of memberIndexes) {
      if (end <= start || !prev.has(end)) continue
      const path: number[] = []
      const edgeDistances: number[] = []
      let cursor = end
      while (cursor !== start) {
        const step = prev.get(cursor)
        if (!step) break
        path.push(cursor)
        edgeDistances.push(step.distance)
        cursor = step.from
      }
      path.push(start)
      path.reverse()
      edgeDistances.reverse()
      const endpointDistance = distanceTable.get(pairKey(start, end)) ?? 0
      if (endpointDistance > threshold && (!best || path.length < best.path.length)) {
        best = { path, edgeDistances, endpointDistance }
      }
    }
  }
  return best
}

/**
 * Groups perceptual hashes by single-linkage connected components of
 * Hamming distance <= threshold. Every pair, group edge, diameter and a
 * concrete chain path (when endpoints exceed threshold) is retained in JSON.
 */
export function buildPhashGroupReport(
  inputs: PhashFileInput[],
  rawConfig: unknown = DEFAULT_PHASH_CONFIG,
): PhashGroupReport {
  if (!Array.isArray(inputs) || inputs.length < 1) throw new E('PHASH-1006', 'no files')
  if (inputs.length > MAX_PHASH_FILES) throw new E('PHASH-1004', 'file count limit exceeded')
  const config = parsePhashConfig(rawConfig)
  const hashBits = config.bits * config.bits
  const expectedHex = hashBits / 4
  for (let i = 0; i < inputs.length; i += 1) {
    const input = inputs[i]
    if (!input || typeof input.hash !== 'string' || input.hash.length !== expectedHex || !/^[0-9a-fA-F]+$/.test(input.hash)) {
      throw new E('PHASH-1001', 'invalid hash')
    }
    if (input.index !== i + 1 || !Number.isInteger(input.width) || !Number.isInteger(input.height) || input.width < 1 || input.height < 1) {
      throw new E('PHASH-1001', 'invalid file metadata')
    }
  }
  const pairs: PhashPair[] = []
  const distanceTable = new Map<string, number>()
  for (let i = 0; i < inputs.length; i += 1) {
    for (let j = i + 1; j < inputs.length; j += 1) {
      const distance = hammingDistanceHex(inputs[i].hash, inputs[j].hash)
      distanceTable.set(pairKey(i + 1, j + 1), distance)
      pairs.push({ a: i + 1, b: j + 1, distance, withinThreshold: distance <= config.threshold })
    }
  }
  const parent = inputs.map((_, index) => index + 1)
  const find = (x: number): number => {
    let root = x
    while (parent[root - 1] !== root) root = parent[root - 1]
    while (parent[x - 1] !== x) {
      const next = parent[x - 1]
      parent[x - 1] = root
      x = next
    }
    return root
  }
  const union = (a: number, b: number): void => {
    const ra = find(a)
    const rb = find(b)
    if (ra === rb) return
    if (ra < rb) parent[rb - 1] = ra
    else parent[ra - 1] = rb
  }
  for (const pair of pairs) if (pair.withinThreshold) union(pair.a, pair.b)
  const components = new Map<number, number[]>()
  for (let i = 1; i <= inputs.length; i += 1) {
    const root = find(i)
    const list = components.get(root) ?? []
    list.push(i)
    components.set(root, list)
  }
  const groups: PhashGroup[] = []
  const files: PhashFileRecord[] = inputs.map((input, index) => {
    let nearestIndex: number | null = null
    let nearestDistance: number | null = null
    for (const pair of pairs) {
      if (pair.a !== index + 1 && pair.b !== index + 1) continue
      const other = pair.a === index + 1 ? pair.b : pair.a
      if (nearestDistance === null || pair.distance < nearestDistance) {
        nearestDistance = pair.distance
        nearestIndex = other
      }
    }
    return {
      ...input,
      hash: input.hash.toLowerCase(),
      bits: config.bits,
      role: 'unique',
      groupId: null,
      nearestIndex,
      nearestDistance,
    }
  })
  const sortedComponents = [...components.values()].filter((members) => members.length >= 2).sort((a, b) => a[0] - b[0])
  for (const memberIndexes of sortedComponents) {
    const groupId = `g${groups.length + 1}`
    const memberSet = new Set(memberIndexes)
    const edges: GraphEdge[] = []
    for (const pair of pairs) {
      if (memberSet.has(pair.a) && memberSet.has(pair.b) && pair.withinThreshold) {
        edges.push({ a: pair.a, b: pair.b, distance: pair.distance })
      }
    }
    let diameter = 0
    for (const pair of pairs) {
      if (memberSet.has(pair.a) && memberSet.has(pair.b)) diameter = Math.max(diameter, pair.distance)
    }
    const chainExample = findChainExample(memberIndexes, edges, config.threshold, diameter, distanceTable)
    groups.push({
      groupId,
      size: memberIndexes.length,
      members: memberIndexes.map((index) => {
        const input = inputs[index - 1]
        return {
          id: input.id,
          index: input.index,
          name: input.name,
          bytes: input.bytes,
          width: input.width,
          height: input.height,
          hash: input.hash.toLowerCase(),
        }
      }),
      edges: edges.map((edge) => ({ a: edge.a, b: edge.b, distance: edge.distance })),
      diameter,
      isChain: diameter > config.threshold,
      chainExample,
    })
    for (const index of memberIndexes) {
      files[index - 1].groupId = groupId
      files[index - 1].role = 'member'
    }
  }
  const groupedFiles = files.filter((file) => file.role === 'member').length
  return {
    tool: 'phash-group',
    version: '1.0',
    algorithm: 'block-mean-hash',
    distance: 'hamming',
    bits: config.bits,
    hashBits,
    threshold: config.threshold,
    notice: PHASH_NOTICE,
    semantics: PHASH_SEMANTICS,
    files,
    groups,
    pairs,
    summary: {
      totalFiles: files.length,
      groups: groups.length,
      groupedFiles,
      uniqueFiles: files.length - groupedFiles,
      pairCount: pairs.length,
      bits: config.bits,
      hashBits,
      threshold: config.threshold,
    },
  }
}

export function phashGroupJson(report: PhashGroupReport): string {
  return JSON.stringify(report, null, 2)
}
