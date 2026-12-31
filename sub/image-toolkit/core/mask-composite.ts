import { ToolkitError as E } from './errors'

export const MAX_MASK_COMPOSITE_EDGE = 4096
export const MAX_MASK_COMPOSITE_PIXELS = 4_000_000
export const MAX_MASK_COMPOSITE_OPERATIONS = 128_000_000
export const MASK_COMPOSITE_OPERATION_FACTOR = 24

export const MASK_COMPOSITE_SEMANTICS =
  'equal-size foreground, background and mask; maskValue = maskAlpha=0 ? 0 : round(round(Rec709 R,G,B) * maskAlpha / 255); effectiveForegroundAlpha = round(foregroundAlpha * maskValue / 255); straight-alpha source-over onto background: den = fs*255 + ba*(255-fs), outA = round(den/255), outC = round((Fc*fs*255 + Bc*ba*(255-fs))/den) when den>0; both alpha=0 outputs (0,0,0,0); hidden RGB at alpha=0 never read'

export interface MaskCompositeOptions {
  shouldCancel?: () => boolean
  yieldEvery?: () => Promise<void>
}

export interface MaskCompositeResult {
  data: Uint8ClampedArray
  width: number
  height: number
  totalPixels: number
  operations: number
  visibleMaskPixels: number
  maskedForegroundPixels: number
  transparentOutputPixels: number
  semantics: string
}

export interface MaskCompositeReport {
  width: number
  height: number
  totalPixels: number
  operations: number
  visibleMaskPixels: number
  maskedForegroundPixels: number
  transparentOutputPixels: number
  semantics: string
}

/**
 * Three-input mask compositing: the grayscale/alpha mask scales only the
 * foreground's alpha, then the masked foreground is placed over the equal-size
 * background with straight-alpha source-over. Output keeps the real alpha.
 */
export async function compositeMaskPixels(
  fgData: Uint8ClampedArray | Uint8Array,
  fgWidth: number,
  fgHeight: number,
  bgData: Uint8ClampedArray | Uint8Array,
  bgWidth: number,
  bgHeight: number,
  maskData: Uint8ClampedArray | Uint8Array,
  maskWidth: number,
  maskHeight: number,
  options: MaskCompositeOptions = {},
): Promise<MaskCompositeResult> {
  if (
    !Number.isInteger(fgWidth) || !Number.isInteger(fgHeight) || fgWidth < 1 || fgHeight < 1 ||
    !Number.isInteger(bgWidth) || !Number.isInteger(bgHeight) || bgWidth < 1 || bgHeight < 1 ||
    !Number.isInteger(maskWidth) || !Number.isInteger(maskHeight) || maskWidth < 1 || maskHeight < 1
  ) throw new E('MASKCOMP-1001', 'invalid dimensions')
  if (fgWidth !== bgWidth || fgHeight !== bgHeight || fgWidth !== maskWidth || fgHeight !== maskHeight) {
    throw new E('MASKCOMP-1005', 'foreground, background and mask must have equal dimensions')
  }
  if (fgWidth > MAX_MASK_COMPOSITE_EDGE || fgHeight > MAX_MASK_COMPOSITE_EDGE) throw new E('MASKCOMP-1004', 'edge limit exceeded')
  const totalPixels = fgWidth * fgHeight
  if (totalPixels > MAX_MASK_COMPOSITE_PIXELS) throw new E('MASKCOMP-1004', 'pixel limit exceeded')
  const operations = totalPixels * MASK_COMPOSITE_OPERATION_FACTOR
  if (!Number.isFinite(operations) || operations > MAX_MASK_COMPOSITE_OPERATIONS) throw new E('MASKCOMP-1004', 'operation limit exceeded')
  if (
    fgData.length < totalPixels * 4 || bgData.length < totalPixels * 4 || maskData.length < totalPixels * 4
  ) throw new E('MASKCOMP-1001', 'invalid pixel buffers')

  const yieldEvery = options.yieldEvery ?? (() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  const check = () => {
    if (options.shouldCancel?.()) throw new E('MASKCOMP-9001', 'cancelled')
  }
  const yieldPoint = async () => {
    check()
    await yieldEvery()
    check()
  }
  const out = new Uint8ClampedArray(totalPixels * 4)
  let visibleMaskPixels = 0
  let maskedForegroundPixels = 0
  let transparentOutputPixels = 0
  await yieldPoint()
  for (let y = 0; y < fgHeight; y += 1) {
    if (y > 0 && y % 16 === 0) await yieldPoint()
    for (let x = 0; x < fgWidth; x += 1) {
      const at = (y * fgWidth + x) * 4
      const maskAlpha = maskData[at + 3]
      let maskValue = 0
      if (maskAlpha > 0) {
        const luma = Math.round(0.2126 * maskData[at] + 0.7152 * maskData[at + 1] + 0.0722 * maskData[at + 2])
        maskValue = Math.round((luma * maskAlpha) / 255)
      }
      if (maskValue > 0) visibleMaskPixels += 1
      const fgAlpha = fgData[at + 3]
      const fs = Math.round((fgAlpha * maskValue) / 255)
      if (fs > 0) maskedForegroundPixels += 1
      const ba = bgData[at + 3]
      const den = fs * 255 + ba * (255 - fs)
      if (den === 0) {
        transparentOutputPixels += 1
        continue
      }
      out[at] = Math.max(0, Math.min(255, Math.round((fgData[at] * fs * 255 + bgData[at] * ba * (255 - fs)) / den)))
      out[at + 1] = Math.max(0, Math.min(255, Math.round((fgData[at + 1] * fs * 255 + bgData[at + 1] * ba * (255 - fs)) / den)))
      out[at + 2] = Math.max(0, Math.min(255, Math.round((fgData[at + 2] * fs * 255 + bgData[at + 2] * ba * (255 - fs)) / den)))
      out[at + 3] = Math.max(0, Math.min(255, Math.round(den / 255)))
    }
  }
  check()
  return {
    data: out,
    width: fgWidth,
    height: fgHeight,
    totalPixels,
    operations,
    visibleMaskPixels,
    maskedForegroundPixels,
    transparentOutputPixels,
    semantics: MASK_COMPOSITE_SEMANTICS,
  }
}
