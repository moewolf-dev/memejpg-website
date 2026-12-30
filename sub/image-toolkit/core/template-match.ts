import { ToolkitError as E } from './errors'
import type { ConfigWarning as W } from './exif'

export const MAX_MATCH_EDGE = 4096
export const MAX_MATCH_IMAGE_PIXELS = 4_000_000
export const MAX_MATCH_TEMPLATE_PIXELS = 1_000_000
export const MAX_MATCH_WINDOWS = 1_000_000
export const MAX_MATCH_OPERATIONS = 100_000_000
export const MATCH_TEMPLATE_YIELD_PIXELS = 65_536
export const MATCH_PAIR_YIELD_ITERATIONS = 1_000_000
export const MATCH_MIN_THRESHOLD = 0
export const MATCH_MAX_THRESHOLD = 1
export const MATCH_MARKER_COLOR = '#ff0000'
export const MATCH_MARKER_THICKNESS = 2
export const DEFAULT_MATCH_CONFIG: TemplateMatchConfig = { threshold: 0.8 }
export const MATCH_ALPHA_RULE =
  'template alpha=0 pixels excluded; image alpha=0 pixels excluded from pairs; alpha>0 weights equally; unassociated RGB used; output alpha=0 clears hidden RGB'
export const MATCH_ZERO_VARIANCE_RULE =
  'template active pixels <2 => empty-template; constant active template luma => constant-template; any window with <2 valid pairs or constant template/image luma => degenerate and not rankable; no rankable window => no-valid-window'
export const MATCH_TIE_BREAK_RULE =
  'strictly greater score replaces the best; exact score ties keep the earliest top-to-bottom then left-to-right window'
export const MATCH_NCC_SEMANTICS =
  'same-scale grayscale zero-mean normalized cross-correlation: luma=round(0.2126R+0.7152G+0.0722B); NCC=cov(T,I)/sqrt(varT*varI) over valid pairs; score clamped to [-1,1]; winning top-left is reported as an integer x,y box of template size'
export const MATCH_NOTICE =
  'reports only the highest same-scale normalized cross-correlation window; it is not object detection, recognition, scale-invariant or rotation-invariant matching'

export interface TemplateMatchConfig {
  threshold: number
}

export interface TemplateMatchOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
  imageName?: string
  templateName?: string
}

export interface MatchBox {
  x: number
  y: number
  width: number
  height: number
  score: number
  validPairs: number
}

export type MatchReason = 'matched' | 'below-threshold' | 'constant-template' | 'empty-template' | 'no-valid-window'

export interface MatchReport {
  tool: 'template-match'
  version: '1.0'
  method: 'same-scale-grayscale-ncc'
  image: { name: string; width: number; height: number }
  template: { name: string; width: number; height: number }
  config: { threshold: number }
  luma: 'round(Rec.709 R,G,B)'
  alphaRule: string
  zeroVarianceRule: string
  tieBreakRule: string
  limits: {
    maxEdge: number
    maxImagePixels: number
    maxTemplatePixels: number
    maxWindows: number
    maxOperations: number
  }
  windowsTotal: number
  evaluatedWindows: number
  validWindows: number
  degenerateWindows: number
  matched: boolean
  reason: MatchReason
  best: MatchBox | null
  box: { x: number; y: number; width: number; height: number } | null
  marker: { color: string; thickness: number }
  notice: string
}

export interface TemplateMatchResult {
  marked: Uint8ClampedArray
  report: MatchReport
}

function isThreshold(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= MATCH_MIN_THRESHOLD && value <= MATCH_MAX_THRESHOLD
}

/** Patch-oriented normalization for the versioned page API: invalid values are reported and ignored. */
export function normalizeTemplateMatchConfig(
  input: unknown,
  base: TemplateMatchConfig = DEFAULT_MATCH_CONFIG,
): { config: TemplateMatchConfig; warnings: W[] } {
  const warnings: W[] = []
  const config = { ...base }
  if (input == null) return { config, warnings }
  if (typeof input !== 'object' || Array.isArray(input)) {
    warnings.push({ field: 'config', reason: 'expected-object' })
    return { config, warnings }
  }
  const raw = (input as Record<string, unknown>).threshold
  if (raw !== undefined) {
    const value = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : Number.NaN
    if (!isThreshold(value)) warnings.push({ field: 'threshold', reason: `expected-${MATCH_MIN_THRESHOLD}-${MATCH_MAX_THRESHOLD}` })
    else config.threshold = value
  }
  return { config, warnings }
}

export function parseTemplateMatchConfig(input: unknown): TemplateMatchConfig {
  if (input == null) return { ...DEFAULT_MATCH_CONFIG }
  if (typeof input !== 'object' || Array.isArray(input)) throw new E('MATCH-1001', 'config must be an object')
  const raw = (input as Record<string, unknown>).threshold
  if (raw === undefined) return { ...DEFAULT_MATCH_CONFIG }
  const value = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : Number.NaN
  if (!isThreshold(value)) throw new E('MATCH-1001', `threshold must be a finite number ${MATCH_MIN_THRESHOLD}..${MATCH_MAX_THRESHOLD}`)
  return { threshold: value }
}

function lumaAt(data: Uint8ClampedArray | Uint8Array, at: number): number {
  return Math.round(0.2126 * data[at] + 0.7152 * data[at + 1] + 0.0722 * data[at + 2])
}

/**
 * Same-scale template matching by grayscale zero-mean normalized cross-correlation.
 * Scan order is top-to-bottom, left-to-right; windows with fewer than two valid
 * pairs or zero luma variance in template or image are degenerate and excluded.
 * The marked output is a copy of the image with hidden transparent RGB cleared
 * and an opaque red inside-border drawn only when the best score reaches threshold.
 * Template preprocessing yields every MATCH_TEMPLATE_YIELD_PIXELS attempted
 * pixels and the NCC inner loop yields every MATCH_PAIR_YIELD_ITERATIONS
 * attempted pairs (including transparent skips), checking cancellation before
 * and after every yield so cancellation is observed mid-preprocessing or
 * mid-window even for a single same-height or degenerate window.
 */
export async function templateMatchPixels(
  imageData: Uint8ClampedArray | Uint8Array,
  imageWidth: number,
  imageHeight: number,
  templateData: Uint8ClampedArray | Uint8Array,
  templateWidth: number,
  templateHeight: number,
  rawConfig: unknown = DEFAULT_MATCH_CONFIG,
  options: TemplateMatchOptions = {},
): Promise<TemplateMatchResult> {
  if (
    !Number.isInteger(imageWidth) || !Number.isInteger(imageHeight) || imageWidth < 1 || imageHeight < 1 ||
    !Number.isInteger(templateWidth) || !Number.isInteger(templateHeight) || templateWidth < 1 || templateHeight < 1
  ) throw new E('MATCH-1001', 'invalid dimensions')
  const imagePixels = imageWidth * imageHeight
  const templatePixels = templateWidth * templateHeight
  if (
    imageWidth > MAX_MATCH_EDGE || imageHeight > MAX_MATCH_EDGE ||
    templateWidth > MAX_MATCH_EDGE || templateHeight > MAX_MATCH_EDGE
  ) throw new E('MATCH-1004', 'edge limit exceeded')
  if (imagePixels > MAX_MATCH_IMAGE_PIXELS || templatePixels > MAX_MATCH_TEMPLATE_PIXELS) throw new E('MATCH-1004', 'pixel limit exceeded')
  if (imageData.length < imagePixels * 4 || templateData.length < templatePixels * 4) throw new E('MATCH-1001', 'invalid pixels')
  const { threshold } = parseTemplateMatchConfig(rawConfig)
  if (templateWidth > imageWidth || templateHeight > imageHeight) throw new E('MATCH-1009', 'template must fit inside image')
  const winW = imageWidth - templateWidth + 1
  const winH = imageHeight - templateHeight + 1
  const windowsTotal = winW * winH
  if (windowsTotal > MAX_MATCH_WINDOWS) throw new E('MATCH-1004', 'window limit exceeded')
  const operations = imagePixels + templatePixels + windowsTotal * templatePixels
  if (operations > MAX_MATCH_OPERATIONS || !Number.isFinite(operations)) throw new E('MATCH-1004', 'operation budget exceeded')

  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('MATCH-9001', 'cancelled')
  }
  const tick = async (index: number, step: number) => {
    if (index && index % step === 0) {
      check()
      await yieldEvery()
    }
    check()
  }
  const yieldPoint = async () => {
    check()
    await yieldEvery()
    check()
  }

  const imageLuma = new Uint8Array(imagePixels)
  const marked = new Uint8ClampedArray(imagePixels * 4)
  await tick(0, 8)
  for (let y = 0; y < imageHeight; y += 1) {
    await tick(y, 16)
    for (let x = 0; x < imageWidth; x += 1) {
      const at = (y * imageWidth + x) * 4
      const alpha = imageData[at + 3]
      if (alpha === 0) continue
      imageLuma[y * imageWidth + x] = lumaAt(imageData, at)
      marked[at] = imageData[at]
      marked[at + 1] = imageData[at + 1]
      marked[at + 2] = imageData[at + 2]
      marked[at + 3] = alpha
    }
  }

  const activeOffsets = new Int32Array(templatePixels)
  const activeLumas = new Uint8Array(templatePixels)
  let activeCount = 0
  let minTemplateLuma = 256
  let maxTemplateLuma = -1
  let templateYieldRemaining = MATCH_TEMPLATE_YIELD_PIXELS
  for (let ty = 0; ty < templateHeight; ty += 1) {
    let tx = 0
    while (tx < templateWidth) {
      const take = Math.min(templateWidth - tx, templateYieldRemaining)
      const end = tx + take
      for (; tx < end; tx += 1) {
        const at = (ty * templateWidth + tx) * 4
        // Count every template pixel attempt (including transparent skips) toward the yield block.
        if (templateData[at + 3] === 0) continue
        const value = lumaAt(templateData, at)
        activeOffsets[activeCount] = ty * imageWidth + tx
        activeLumas[activeCount] = value
        activeCount += 1
        if (value < minTemplateLuma) minTemplateLuma = value
        if (value > maxTemplateLuma) maxTemplateLuma = value
      }
      templateYieldRemaining -= take
      if (templateYieldRemaining === 0) {
        templateYieldRemaining = MATCH_TEMPLATE_YIELD_PIXELS
        await yieldPoint()
      }
    }
  }
  check()

  let reason: MatchReason = 'no-valid-window'
  let best: MatchBox | null = null
  let evaluatedWindows = 0
  let validWindows = 0
  let degenerateWindows = 0
  if (activeCount < 2) {
    reason = 'empty-template'
  } else if (minTemplateLuma === maxTemplateLuma) {
    reason = 'constant-template'
  } else {
    let pairYieldRemaining = MATCH_PAIR_YIELD_ITERATIONS
    for (let y = 0; y < winH; y += 1) {
      for (let x = 0; x < winW; x += 1) {
        evaluatedWindows += 1
        const base = y * imageWidth + x
        let n = 0
        let sumT = 0
        let sumI = 0
        let sumTT = 0
        let sumII = 0
        let sumTI = 0
        let minT = 256
        let maxT = -1
        let minI = 256
        let maxI = -1
        let k = 0
        while (k < activeCount) {
          const take = Math.min(activeCount - k, pairYieldRemaining)
          const end = k + take
          for (; k < end; k += 1) {
            const index = base + activeOffsets[k]
            // Count every pair attempt (including transparent image-pixel skips) toward the yield block.
            if (imageData[index * 4 + 3] === 0) continue
            const t = activeLumas[k]
            const i = imageLuma[index]
            n += 1
            sumT += t
            sumI += i
            sumTT += t * t
            sumII += i * i
            sumTI += t * i
            if (t < minT) minT = t
            if (t > maxT) maxT = t
            if (i < minI) minI = i
            if (i > maxI) maxI = i
          }
          pairYieldRemaining -= take
          if (pairYieldRemaining === 0) {
            pairYieldRemaining = MATCH_PAIR_YIELD_ITERATIONS
            await yieldPoint()
          }
        }
        if (n < 2 || minT === maxT || minI === maxI) {
          degenerateWindows += 1
          continue
        }
        const covariance = sumTI - (sumT * sumI) / n
        const varianceT = sumTT - (sumT * sumT) / n
        const varianceI = sumII - (sumI * sumI) / n
        if (!(varianceT > 0) || !(varianceI > 0)) {
          degenerateWindows += 1
          continue
        }
        let score = covariance / Math.sqrt(varianceT * varianceI)
        if (!Number.isFinite(score)) {
          degenerateWindows += 1
          continue
        }
        score = Math.max(-1, Math.min(1, score))
        if (Object.is(score, -0)) score = 0
        validWindows += 1
        if (best === null || score > best.score) {
          best = { x, y, width: templateWidth, height: templateHeight, score, validPairs: n }
        }
      }
    }
    check()
    if (best === null) reason = 'no-valid-window'
    else if (best.score >= threshold) reason = 'matched'
    else reason = 'below-threshold'
  }

  const matched = reason === 'matched' && best !== null
  const box = matched && best !== null ? { x: best.x, y: best.y, width: best.width, height: best.height } : null
  if (box !== null) {
    const left = box.x
    const top = box.y
    const right = box.x + box.width - 1
    const bottom = box.y + box.height - 1
    for (let y = top; y <= bottom; y += 1) {
      for (let x = left; x <= right; x += 1) {
        const edge =
          x - left < MATCH_MARKER_THICKNESS ||
          right - x < MATCH_MARKER_THICKNESS ||
          y - top < MATCH_MARKER_THICKNESS ||
          bottom - y < MATCH_MARKER_THICKNESS
        if (!edge) continue
        const at = (y * imageWidth + x) * 4
        marked[at] = 255
        marked[at + 1] = 0
        marked[at + 2] = 0
        marked[at + 3] = 255
      }
    }
  }

  return {
    marked,
    report: {
      tool: 'template-match',
      version: '1.0',
      method: 'same-scale-grayscale-ncc',
      image: { name: options.imageName ?? 'image', width: imageWidth, height: imageHeight },
      template: { name: options.templateName ?? 'template', width: templateWidth, height: templateHeight },
      config: { threshold },
      luma: 'round(Rec.709 R,G,B)',
      alphaRule: MATCH_ALPHA_RULE,
      zeroVarianceRule: MATCH_ZERO_VARIANCE_RULE,
      tieBreakRule: MATCH_TIE_BREAK_RULE,
      limits: {
        maxEdge: MAX_MATCH_EDGE,
        maxImagePixels: MAX_MATCH_IMAGE_PIXELS,
        maxTemplatePixels: MAX_MATCH_TEMPLATE_PIXELS,
        maxWindows: MAX_MATCH_WINDOWS,
        maxOperations: MAX_MATCH_OPERATIONS,
      },
      windowsTotal,
      evaluatedWindows,
      validWindows,
      degenerateWindows,
      matched,
      reason,
      best,
      box,
      marker: { color: MATCH_MARKER_COLOR, thickness: MATCH_MARKER_THICKNESS },
      notice: MATCH_NOTICE,
    },
  }
}
