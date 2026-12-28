import { ToolkitError as E } from './errors'

export const HISTOGRAM_EQUALIZE_SEMANTICS =
  'gray=round(Rec709); alpha=0 excluded; CDF LUT low bin->0, scale 255/(N-hist[low]); single/empty unchanged; alpha kept, alpha=0 RGB=0'

export interface HistogramEqualizeOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

/**
 * Global grayscale histogram equalization over non-transparent pixels.
 * Alpha=0 pixels are excluded and cleared to transparent black; alpha>0 is preserved.
 */
export async function equalizeHistogramPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  options: HistogramEqualizeOptions = {},
): Promise<{ data: Uint8ClampedArray; width: number; height: number }> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new E('HISTEQ-1001', 'invalid')
  const total = width * height
  if (width > 8192 || height > 8192 || total > 16_777_216 || total * 2 > 33_554_432) {
    throw new E('HISTEQ-1004', 'limit')
  }
  if (data.length < total * 4) throw new E('HISTEQ-1001', 'invalid')
  const out = new Uint8ClampedArray(total * 4)
  const hist = new Uint32Array(256)
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('HISTEQ-9001', 'cancelled')
  }
  const span = width * 16
  const luma = (at: number) => Math.round(0.2126 * data[at] + 0.7152 * data[at + 1] + 0.0722 * data[at + 2])
  let n = 0
  check()
  for (let i = 0; i < total; i += 1) {
    if (i && i % span === 0) {
      check()
      await yieldEvery()
    }
    const at = i * 4
    if (!data[at + 3]) continue
    hist[luma(at)] += 1
    n += 1
  }
  check()
  const lut = new Uint8Array(256)
  if (n) {
    let low = 0
    while (!hist[low]) low += 1
    if (hist[low] === n) lut[low] = low
    else {
      const scale = 255 / (n - hist[low])
      let sum = 0
      for (let j = low + 1; j < 256; j += 1) {
        sum += hist[j]
        lut[j] = Math.round(sum * scale)
      }
    }
  }
  for (let i = 0; i < total; i += 1) {
    if (i && i % span === 0) {
      check()
      await yieldEvery()
    }
    const at = i * 4
    const alpha = data[at + 3]
    if (!alpha) continue
    const value = lut[luma(at)]
    out[at] = value
    out[at + 1] = value
    out[at + 2] = value
    out[at + 3] = alpha
  }
  return { data: out, width, height }
}
