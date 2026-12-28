import { ToolkitError as E } from './errors'

export const ALPHA_MASK_SEMANTICS =
  'luma=round(Rec709 R,G,B); maskA=0 => mask=0 else mask=round(luma*maskA/255); outA=round(baseA*mask/255); outA=0 => RGB=0'

export interface AlphaMaskOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface AlphaMaskResult {
  data: Uint8ClampedArray
  width: number
  height: number
}

/** Same-size grayscale mask as alpha: outA=round(baseA*mask/255); maskA=0 zeroes mask; outA=0 clears RGB. */
export async function applyAlphaMaskPixels(
  baseData: Uint8ClampedArray | Uint8Array,
  baseWidth: number,
  baseHeight: number,
  maskData: Uint8ClampedArray | Uint8Array,
  maskWidth: number,
  maskHeight: number,
  options: AlphaMaskOptions = {},
): Promise<AlphaMaskResult> {
  if (baseWidth !== maskWidth || baseHeight !== maskHeight) throw new E('ALPHAMASK-1005', 'size mismatch')
  if (
    !Number.isInteger(baseWidth) || !Number.isInteger(baseHeight) || baseWidth < 1 || baseHeight < 1 ||
    baseData.length < baseWidth * baseHeight * 4 || maskData.length < baseWidth * baseHeight * 4
  ) throw new E('ALPHAMASK-1001', 'invalid')
  const out = new Uint8ClampedArray(baseWidth * baseHeight * 4)
  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const checkCancel = () => {
    if (options.shouldCancel?.()) throw new E('ALPHAMASK-9001', 'cancelled')
  }
  checkCancel()
  for (let y = 0; y < baseHeight; y += 1) {
    if (y > 0 && y % 16 === 0) {
      checkCancel()
      await yieldEvery()
    }
    for (let x = 0; x < baseWidth; x += 1) {
      const at = (y * baseWidth + x) * 4
      const maskAlpha = maskData[at + 3]
      const luma = maskAlpha > 0
        ? Math.round(0.2126 * maskData[at] + 0.7152 * maskData[at + 1] + 0.0722 * maskData[at + 2])
        : 0
      const alpha = Math.round((baseData[at + 3] * Math.round((luma * maskAlpha) / 255)) / 255)
      if (alpha === 0) continue
      out[at] = baseData[at]
      out[at + 1] = baseData[at + 1]
      out[at + 2] = baseData[at + 2]
      out[at + 3] = alpha
    }
  }
  return { data: out, width: baseWidth, height: baseHeight }
}
