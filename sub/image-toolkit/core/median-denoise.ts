import { ToolkitError as E } from './errors'

export const MAX_MEDIAN_EDGE = 4096
export const MAX_MEDIAN_PIXELS = 2_000_000
export const MAX_MEDIAN_OPERATIONS = 18_000_000
export const MEDIAN_ALPHA_SEMANTICS = 'alpha median over all 9 clamped samples; RGB median only over alpha>0; output alpha=0 RGB cleared to 0'

export interface MedianDenoiseOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface MedianDenoiseResult {
  data: Uint8ClampedArray
  modifiedPixels: number
  totalPixels: number
  operations: number
}

function median(values: Uint8Array, count: number): number {
  if (count === 0) return 0
  for (let i = 1; i < count; i += 1) {
    const value = values[i]
    let j = i - 1
    while (j >= 0 && values[j] > value) {
      values[j + 1] = values[j]
      j -= 1
    }
    values[j + 1] = value
  }
  const mid = count >> 1
  return count & 1 ? values[mid] : Math.round((values[mid - 1] + values[mid]) / 2)
}

/**
 * Fixed 3x3 (radius 1) median denoise with replicated edges.
 * The alpha output is the median of all 9 clamped alpha samples; RGB medians use
 * only neighbors with alpha > 0, and output alpha=0 pixels are cleared to RGB 0.
 */
export async function medianDenoisePixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  options: MedianDenoiseOptions = {},
): Promise<MedianDenoiseResult> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new E('MEDIAN-1001', 'invalid dimensions')
  }
  if (width > MAX_MEDIAN_EDGE || height > MAX_MEDIAN_EDGE || width * height > MAX_MEDIAN_PIXELS) {
    throw new E('MEDIAN-1004', `image exceeds ${MAX_MEDIAN_EDGE}px edge or ${MAX_MEDIAN_PIXELS} pixels`)
  }
  const total = width * height
  if (data.length < total * 4) throw new E('MEDIAN-1001', 'invalid pixels')
  const operations = width * height * 9
  if (operations > MAX_MEDIAN_OPERATIONS) throw new E('MEDIAN-1004', 'processing cost exceeds budget')
  const out = new Uint8ClampedArray(total * 4)
  const alphaValues = new Uint8Array(9)
  const rValues = new Uint8Array(9)
  const gValues = new Uint8Array(9)
  const bValues = new Uint8Array(9)
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const checkCancel = () => {
    if (options.shouldCancel?.()) throw new E('MEDIAN-9001', 'cancelled')
  }
  let nextYield = 16
  let modifiedPixels = 0
  checkCancel()
  for (let y = 0; y < height; y += 1) {
    if (y >= nextYield) {
      nextYield += 16
      checkCancel()
      await yieldEvery()
    }
    for (let x = 0; x < width; x += 1) {
      let visible = 0
      let aCount = 0
      for (let oy = -1; oy <= 1; oy += 1) {
        const sy = y + oy < 0 ? 0 : y + oy >= height ? height - 1 : y + oy
        for (let ox = -1; ox <= 1; ox += 1) {
          const sx = x + ox < 0 ? 0 : x + ox >= width ? width - 1 : x + ox
          const si = (sy * width + sx) * 4
          const alpha = data[si + 3]
          alphaValues[aCount] = alpha
          aCount += 1
          if (alpha > 0) {
            rValues[visible] = data[si]
            gValues[visible] = data[si + 1]
            bValues[visible] = data[si + 2]
            visible += 1
          }
        }
      }
      const di = (y * width + x) * 4
      const outAlpha = median(alphaValues, 9)
      out[di + 3] = outAlpha
      let outR = 0
      let outG = 0
      let outB = 0
      if (outAlpha > 0) {
        outR = median(rValues, visible)
        outG = median(gValues, visible)
        outB = median(bValues, visible)
      }
      out[di] = outR
      out[di + 1] = outG
      out[di + 2] = outB
      if (outR !== data[di] || outG !== data[di + 1] || outB !== data[di + 2] || outAlpha !== data[di + 3]) modifiedPixels += 1
    }
  }
  return { data: out, modifiedPixels, totalPixels: total, operations }
}
