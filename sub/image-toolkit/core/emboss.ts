import { ToolkitError as E } from './errors'

export const EMBOSS_SEMANTICS = 'luma=round(Rec709); +128 clamp; clamp edge; alpha-0 neighbor=center luma; alpha kept; alpha-0 RGB=0'

export interface EmbossOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

const KERNEL = [-2, -1, 0, -1, 0, 1, 0, 1, 2] as const

/**
 * Fixed-direction 3x3 grayscale emboss.
 * Uniform regions map to neutral gray 128; transparent neighbors use center luma
 * (their hidden RGB never contributes); output alpha 0 clears hidden RGB.
 */
export async function embossPixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  options: EmbossOptions = {},
): Promise<{ data: Uint8ClampedArray; width: number; height: number }> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new E('EMBOSS-1001', 'invalid')
  const total = width * height
  if (width > 8192 || height > 8192 || total > 4_000_000 || total * 9 > 36_000_000) throw new E('EMBOSS-1004', 'limit')
  if (data.length < total * 4) throw new E('EMBOSS-1001', 'invalid')
  const out = new Uint8ClampedArray(total * 4)
  const luma = new Uint8Array(total)
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('EMBOSS-9001', 'cancelled')
  }
  const span = width * 16
  check()
  for (let i = 0; i < total; i += 1) {
    if (i && i % span === 0) {
      check()
      await yieldEvery()
    }
    const at = i * 4
    if (!data[at + 3]) continue
    luma[i] = Math.round(0.2126 * data[at] + 0.7152 * data[at + 1] + 0.0722 * data[at + 2])
  }
  check()
  for (let i = 0; i < total; i += 1) {
    if (i && i % span === 0) {
      check()
      await yieldEvery()
    }
    const at = i * 4
    const alpha = data[at + 3]
    if (!alpha) continue
    const x = i % width
    const y = (i - x) / width
    const center = luma[i]
    let sum = 0
    let k = 0
    for (let dy = -1; dy <= 1; dy += 1) {
      const sy = y + dy < 0 ? 0 : y + dy >= height ? height - 1 : y + dy
      for (let dx = -1; dx <= 1; dx += 1) {
        const sx = x + dx < 0 ? 0 : x + dx >= width ? width - 1 : x + dx
        const ni = sy * width + sx
        const v = data[ni * 4 + 3] === 0 ? center : luma[ni]
        sum += KERNEL[k] * v
        k += 1
      }
    }
    const value = Math.max(0, Math.min(255, 128 + sum))
    out[at] = value
    out[at + 1] = value
    out[at + 2] = value
    out[at + 3] = alpha
  }
  return { data: out, width, height }
}
